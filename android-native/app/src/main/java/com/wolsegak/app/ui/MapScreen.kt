package com.wolsegak.app.ui

import android.annotation.SuppressLint
import android.os.Handler
import android.os.Looper
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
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
}

/** 웹(wolsegak.com) 지도를 그대로 전체화면으로 띄운다 — 매물·CCTV·버스·안전시설·주변 정보 모두 웹과 같다 */
@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
fun MapScreen() {
    var web by remember { mutableStateOf<WebView?>(null) }
    var ready by remember { mutableStateOf(false) }
    val main = remember { Handler(Looper.getMainLooper()) }

    BackHandler(enabled = web?.canGoBack() == true) { web?.goBack() }

    LaunchedEffect(ready) {
        if (!ready) return@LaunchedEffect
        runCatching { Repo.ensureGeo() }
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
                webChromeClient = WebChromeClient()
                webViewClient = WebViewClient()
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
