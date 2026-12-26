package com.wolsegak.app.ui

import android.annotation.SuppressLint
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Repo
import org.json.JSONObject

/** 지도를 열 때 기준점 (결과 화면 등에서 넘김) */
object MapTarget {
    var univKey: String? = null
    var sgg: String? = null
}

private data class RouteSum(val kind: String, val name: String, val dist: Int, val min: Int, val cams: Int)

@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
fun MapScreen() {
    var web by remember { mutableStateOf<WebView?>(null) }
    var ready by remember { mutableStateOf(false) }
    var areaCams by remember { mutableStateOf<Int?>(null) }
    var routes by remember { mutableStateOf<List<RouteSum>>(emptyList()) }
    var cams by remember { mutableStateOf(true) }
    var q by remember { mutableStateOf("") }
    var hint by remember { mutableStateOf("지도에서 내 집 위치를 눌러 주세요") }
    val main = remember { Handler(Looper.getMainLooper()) }

    fun js(code: String) { web?.evaluateJavascript(code, null) }

    // 학교·동네 검색 → 지도 이동 (학교면 학교 가는 길도 그림)
    fun go(text: String) {
        val t = text.trim(); if (t.isEmpty()) return
        val u = Repo.searchUniv(t).firstOrNull()
        val g = u?.let { Repo.geoOf(it) }
        if (u != null && g != null) {
            js("wsgMove(${g.first},${g.second},4);wsgSchool(${g.first},${g.second},${JSONObject.quote(u.label)})")
            hint = "${u.label} 근처예요. 집 위치를 눌러 주세요"; return
        }
        val a = Repo.searchArea(t)
        val st = a?.let { Repo.stationsIn(it.first.code).firstOrNull() }
        if (st != null) { js("wsgMove(${st.lat},${st.lng},4)"); hint = "${a.first.short} 근처예요. 집 위치를 눌러 주세요" }
        else hint = "찾지 못했어요. 학교 이름이나 \"관악구 신림동\"처럼 적어 주세요"
    }

    LaunchedEffect(ready) {
        if (!ready) return@LaunchedEffect
        runCatching { Repo.ensureGeo() }
        val u = MapTarget.univKey?.let { k -> Repo.univs.firstOrNull { it.key == k } }
        val g = u?.let { Repo.geoOf(it) }
        if (u != null && g != null) { js("wsgMove(${g.first},${g.second},4);wsgSchool(${g.first},${g.second},${JSONObject.quote(u.label)})"); hint = "${u.label} 근처예요. 집 위치를 눌러 주세요" }
        else MapTarget.sgg?.let { c -> Repo.stationsIn(c).firstOrNull()?.let { js("wsgMove(${it.lat},${it.lng},4)") } }
    }

    Box(Modifier.fillMaxSize().background(C.Bg)) {
        AndroidView(modifier = Modifier.fillMaxSize(), factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = android.view.ViewGroup.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
                settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                webChromeClient = android.webkit.WebChromeClient()
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                webViewClient = WebViewClient()
                addJavascriptInterface(object {
                    @JavascriptInterface fun onReady() { main.post { ready = true } }
                    @JavascriptInterface fun onSummary(json: String) {
                        main.post {
                            runCatching {
                                val o = JSONObject(json)
                                areaCams = o.getJSONObject("area").optInt("cams")
                                val a = o.getJSONArray("routes")
                                routes = (0 until a.length()).map { a.getJSONObject(it) }.map { RouteSum(it.optString("kind"), it.optString("name"), it.optInt("dist"), it.optInt("min"), it.optInt("cams")) }
                                hint = ""
                            }
                        }
                    }
                }, "WsgApp")
                loadUrl(Api.BASE + "/app/map/")
                web = this
            }
        })

        Column(Modifier.statusBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp)) {
            Box(Modifier.shadow(4.dp, RoundedCornerShape(16.dp))) { SearchFieldBare(q, "학교 · 동네 검색", { q = it }) { go(q) } }
            Row(Modifier.padding(top = 8.dp).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Pill(if (cams) "CCTV 켜짐" else "CCTV 꺼짐", cams, dark = true) { cams = !cams; js("wsgCams(${cams})") }
            }
        }

        Column(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().shadow(12.dp, RoundedCornerShape(26.dp, 26.dp, 0.dp, 0.dp))
                .clip(RoundedCornerShape(26.dp, 26.dp, 0.dp, 0.dp)).background(Color.White).padding(start = 20.dp, end = 20.dp, top = 10.dp, bottom = 18.dp)
        ) {
            Box(Modifier.align(Alignment.CenterHorizontally).width(40.dp).height(5.dp).clip(RoundedCornerShape(3.dp)).background(Color(0xFFE2D6CC)))
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.Bottom) {
                Text("내 집 주변 안전 동선", fontSize = 19.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.weight(1f))
                Text(areaCams?.let { "반경 300m · CCTV ${it}대" } ?: "반경 300m", style = SubStyle)
            }
            if (hint.isNotEmpty()) Text(hint, style = SubStyle, fontSize = 14.sp, modifier = Modifier.padding(top = 10.dp))
            routes.forEach { r ->
                val school = r.kind == "school"
                Row(
                    Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (school) Color(0xFFEFF6FF) else C.Soft).padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(Modifier.size(10.dp, 34.dp).clip(RoundedCornerShape(5.dp)).background(if (school) C.Blue else C.Brand))
                    Column(Modifier.weight(1f)) {
                        Text(if (school) "학교 가는 길" else "${r.name} 가는 길", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                        Text("도보 ${r.min}분 · ${r.dist}m", style = SubStyle)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("${r.cams}대", fontWeight = FontWeight.Black, fontSize = 18.sp, color = C.Good)
                        Text("CCTV", style = SubStyle, fontSize = 12.sp)
                    }
                }
            }
            Text("행정안전부 공공 CCTV 데이터 기준 · 사설 CCTV는 빠져 있어요", style = SubStyle, fontSize = 12.sp, modifier = Modifier.padding(top = 10.dp))
        }
    }
}

@Composable
fun SearchFieldBare(v: String, ph: String, onChange: (String) -> Unit, onDone: () -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White).padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        androidx.compose.material3.Icon(Icons.Filled.Search, null, tint = C.Sub)
        androidx.compose.material3.TextField(
            v, onChange, placeholder = { Text(ph, color = C.Sub) }, singleLine = true, modifier = Modifier.weight(1f),
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(imeAction = androidx.compose.ui.text.input.ImeAction.Search),
            keyboardActions = androidx.compose.foundation.text.KeyboardActions(onSearch = { onDone() }),
            colors = androidx.compose.material3.TextFieldDefaults.colors(
                focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent
            )
        )
        Text("검색", color = C.BrandInk, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { onDone() }.padding(horizontal = 14.dp, vertical = 12.dp))
    }
}
