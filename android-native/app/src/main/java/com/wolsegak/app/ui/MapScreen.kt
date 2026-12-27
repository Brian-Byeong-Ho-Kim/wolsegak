package com.wolsegak.app.ui

import android.annotation.SuppressLint
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Repo

/** 지도를 열 때 기준점 (결과 화면 등에서 넘김) */
object MapTarget {
    var univKey: String? = null
    var sgg: String? = null
    /** 주소(구 동)·장소 이름으로 찾아 그 자리를 보여 준다 */
    var addr: String? = null
    var kw: String? = null
    /** 실거래 한 건: 지번까지 찾아 🏠로 표시 (구 코드, 동, 면적, 보증금, 월세, 계약일) */
    var deal: String? = null
    /** 지도로 옮긴 뒤 「내 예산으로 알아보기」를 펼친다 */
    var budget = false
    /** 지도 탭·🏠: 지도 첫 화면으로 다시 연다 (상세 페이지·예산 창을 닫는다) */
    var home = false
    fun goHome() { home = true; addr = null; kw = null; deal = null; univKey = null; sgg = null; budget = false; go() }
    /** 바뀔 때마다 지도가 새 위치로 이동 */
    val seq = androidx.compose.runtime.mutableIntStateOf(0)
    fun go() { seq.intValue++ }
    fun js(): String? {
        val open = if (budget) ";setTimeout(function(){var b=document.getElementById('amBtn');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();},1500)" else ""
        budget = false
        deal?.let { return "wsgDeal($it)$open" }
        if (addr != null || kw != null) return "wsgGo(${q(addr)},${q(kw)},3)$open"
        return null
    }
    private fun q(v: String?) = if (v == null) "null" else org.json.JSONObject.quote(v)
}

/** 웹(wolsegak.com) 지도를 그대로 전체화면으로 띄운다 — 매물·CCTV·버스·안전시설·주변 정보 모두 웹과 같다 */
@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
fun MapScreen() {
    var web by remember { mutableStateOf<WebView?>(null) }
    var ready by remember { mutableStateOf(false) }
    val main = remember { Handler(Looper.getMainLooper()) }
    // 웹 지도의 「내 위치」: 페이지가 위치를 물으면 안드로이드 위치 권한을 받아서 넘겨 준다
    var geoAsk by remember { mutableStateOf<Pair<String, GeolocationPermissions.Callback>?>(null) }
    val permLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        val ok = r.values.any { it }
        geoAsk?.let { (origin, cb) -> cb.invoke(origin, ok, false) }
        geoAsk = null
    }

    BackHandler(enabled = web?.canGoBack() == true) { web?.goBack() }

    var fresh by remember { mutableStateOf(true) }
    val seq = MapTarget.seq.intValue
    LaunchedEffect(ready, seq) {
        if (!ready) return@LaunchedEffect
        runCatching { Repo.ensureGeo() }
        if (MapTarget.home) {
            MapTarget.home = false
            // 방금 새로 연 지도면 그대로, 이미 쓰던 지도면 첫 화면으로 다시 연다
            if (!fresh) { ready = false; web?.loadUrl(Api.BASE + "/?appmap=1") }
            fresh = false; return@LaunchedEffect
        }
        fresh = false
        MapTarget.js()?.let { web?.evaluateJavascript(it, null); MapTarget.addr = null; MapTarget.kw = null; MapTarget.deal = null; MapTarget.univKey = null; MapTarget.sgg = null; return@LaunchedEffect }
        val u = MapTarget.univKey?.let { k -> Repo.univs.firstOrNull { it.key == k } }
        val g = u?.let { Repo.geoOf(it) }
        if (g != null) web?.evaluateJavascript("wsgMove(${g.first},${g.second},4)", null)
        else MapTarget.sgg?.let { c -> Repo.stationsIn(c).firstOrNull()?.let { web?.evaluateJavascript("wsgMove(${it.lat},${it.lng},5)", null) } }
    }

    Box(Modifier.fillMaxSize().background(C.Bg).statusBarsPadding()) {
        AndroidView(modifier = Modifier.fillMaxSize(), factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                settings.setGeolocationEnabled(true)
                webChromeClient = object : WebChromeClient() {
                    override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                        main.post {
                            geoAsk = origin to callback
                            permLauncher.launch(arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION))
                        }
                    }
                }
                webViewClient = object : WebViewClient() {
                    // 지도 아래 카드의 「이 동네에서 내 방 비교하기」 → 앱 비교 화면으로
                    override fun shouldOverrideUrlLoading(view: WebView, req: android.webkit.WebResourceRequest): Boolean = CompareStart.fromUrl(req.url)
                }
                addJavascriptInterface(object {
                    @JavascriptInterface fun onReady() { main.post { ready = true } }
                    @JavascriptInterface fun onSummary(json: String) {}
                }, "WsgApp")
                loadUrl(Api.BASE + "/?appmap=1")
                web = this
            }
        })
    }
}
