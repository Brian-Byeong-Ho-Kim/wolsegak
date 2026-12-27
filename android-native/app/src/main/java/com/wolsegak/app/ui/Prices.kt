package com.wolsegak.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Judge
import com.wolsegak.app.data.Repo
import com.wolsegak.app.data.Sgg
import com.wolsegak.app.data.Univ
import kotlin.math.roundToInt

private val REGIONS = listOf("서울" to "11", "경기" to "41", "인천" to "28", "부산" to "26", "대구" to "27", "대전" to "30", "광주" to "29", "전체" to "")

/** 시세 탭 → 상세로 넘길 대상 */
object PriceTarget {
    var title = ""; var sgg = ""; var dong: String? = null; var univ: Univ? = null
    /** 웹에 같은 상세 페이지(/u/학교/, /station/역/, /dong/서울-구-동/)가 있으면 그 주소 */
    var web: String? = null
}

@Composable
fun PricesScreen(onMap: (String, String) -> Unit = { _, _ -> }, onOpen: () -> Unit) {
    var ready by remember { mutableStateOf(Repo.univs.isNotEmpty()) }
    var failed by remember { mutableStateOf(false) }
    var tab by remember { mutableStateOf(0) }
    var region by remember { mutableStateOf("11") }
    var q by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { runCatching { Repo.ensureGeo() }.onSuccess { ready = true }.onFailure { failed = true } }

    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BigTitle("시세 둘러보기", "원룸 실거래 중간 월세 · 최근 12개월")
        PriceKindTabs(tab) { tab = it; q = "" }
        if (tab != 2) {
            SearchField(q, when (tab) { 0 -> "학교 이름이나 동 검색"; else -> "동 이름 검색 (예: 신림동, 봉천)" }) { q = it }
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                REGIONS.forEach { (n, c) -> Pill(n, region == c, dark = true) { region = c } }
            }
        }
        when {
            // 역 주변은 웹의 역 시세 페이지(노선도·거리별 시세)를 그대로 보여 준다
            tab == 2 -> StationWeb()
            failed -> ErrorBox("데이터를 불러오지 못했어요.") { failed = false }
            !ready -> Loading()
            tab == 0 -> {
                val list = Repo.univs.filter { (region.isEmpty() || it.sgg.startsWith(region)) && Repo.medianOf(it) != null }
                    .filter { q.isBlank() || Repo.univMatches(it, q) }
                    .sortedByDescending { Repo.medianOf(it) }
                val top = list.firstOrNull()?.let { Repo.medianOf(it) } ?: 1
                if (list.isEmpty() && q.isNotBlank() && dongHits(q, region).isNotEmpty()) DongHitList(q, region, onOpen, onMap)
                else RankList(list.map { Triple(it.label, it.addr.split(' ').take(2).joinToString(" "), Repo.medianOf(it)!!) }, top) { i ->
                    val u = list[i]; PriceTarget.title = u.label; PriceTarget.sgg = u.sgg; PriceTarget.dong = null; PriceTarget.univ = u; PriceTarget.web = "/u/" + android.net.Uri.encode(u.name) + "/"; onOpen()
                }
            }
            tab == 2 -> {
                val list = Repo.stations.filter { (region.isEmpty() || it.sgg.startsWith(region)) && (q.isBlank() || it.name.contains(q.trim())) }.take(200)
                LazyColumn(Modifier.weight(1f).padding(horizontal = 20.dp)) {
                    itemsIndexed(list) { _, st ->
                        Row(
                            Modifier.fillMaxWidth().background(Color.White).clickable { PriceTarget.title = st.name; PriceTarget.sgg = st.sgg; PriceTarget.dong = null; PriceTarget.univ = null; PriceTarget.web = "/station/" + android.net.Uri.encode(st.name) + "/"; onOpen() }.padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(st.name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                                Text(st.region + " · " + st.lines.joinToString(", "), style = SubStyle)
                            }
                            Text("시세 보기", color = C.BrandInk, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        }
                        HorizontalDivider(color = C.Track)
                    }
                }
            }
            else -> if (q.isNotBlank() && dongHits(q, region).isNotEmpty()) DongHitList(q, region, onOpen, onMap) else {
                val list = Repo.sggs.filter { (region.isEmpty() || it.code.startsWith(region)) && (q.isBlank() || it.name.contains(q.trim()) || it.dongs.any { d -> d.contains(q.trim()) }) }
                    .sortedByDescending { it.n }
                LazyColumn(Modifier.weight(1f).padding(horizontal = 20.dp)) {
                    itemsIndexed(list) { i, s ->
                        val dongHit = if (q.isNotBlank()) s.dongs.filter { it.contains(q.trim()) }.take(4) else emptyList()
                        Column(
                            Modifier.fillMaxWidth().clip(RoundedCornerShape(if (i == 0) 18.dp else 0.dp)).background(Color.White)
                                .clickable { PriceTarget.title = s.short; PriceTarget.sgg = s.code; PriceTarget.dong = null; PriceTarget.univ = null; PriceTarget.web = null; onOpen() }
                                .padding(16.dp)
                        ) {
                            Text(s.name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                            Text("최근 12개월 실거래 ${"%,d".format(s.n)}건", style = SubStyle)
                            if (dongHit.isNotEmpty()) Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                dongHit.forEach { d -> Pill("🗺 $d", false) { onMap("${s.name} $d", d) } }
                            }
                        }
                        HorizontalDivider(color = C.Track)
                    }
                }
            }
        }
    }
}

@Composable
fun SearchField(v: String, ph: String, onChange: (String) -> Unit) {
    Row(
        Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.White).padding(start = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(Icons.Filled.Search, null, tint = C.Sub)
        TextField(
            v, onChange, placeholder = { Text(ph, color = C.Sub) }, singleLine = true, modifier = Modifier.fillMaxWidth(),
            colors = TextFieldDefaults.colors(
                focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent
            )
        )
    }
}

@Composable
private fun RankList(rows: List<Triple<String, String, Int>>, top: Int, onClick: (Int) -> Unit) {
    if (rows.isEmpty()) { ErrorBox("검색 결과가 없어요."); return }
    LazyColumn(Modifier.fillMaxWidth().padding(horizontal = 20.dp)) {
        itemsIndexed(rows) { i, (name, sub, m) ->
            Row(
                Modifier.fillMaxWidth().background(Color.White).clickable { onClick(i) }.padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("${i + 1}", fontWeight = FontWeight.Black, fontSize = 15.sp, color = if (i < 3) C.BrandInk else C.Sub, modifier = Modifier.width(28.dp))
                Column(Modifier.weight(1f)) {
                    Text(name, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                    Text(sub, style = SubStyle)
                    Box(Modifier.padding(top = 6.dp).fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(C.Track)) {
                        Box(Modifier.fillMaxHeight().fillMaxWidth(m.toFloat() / top).clip(RoundedCornerShape(3.dp)).background(C.Brand))
                    }
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text("${m}만", fontWeight = FontWeight.Black, fontSize = 18.sp, color = C.Ink)
                    Text("중간 월세", style = SubStyle, fontSize = 12.sp)
                }
            }
            HorizontalDivider(color = C.Track)
        }
    }
}

@Composable
fun PriceDetailScreen(onBack: () -> Unit, onCompare: () -> Unit, onMap: () -> Unit = {}) {
    var st by remember { mutableStateOf<Judge.Stats?>(null) }
    var failed by remember { mutableStateOf(false) }
    var dongs by remember { mutableStateOf<List<String>>(emptyList()) }
    var dong by remember { mutableStateOf(PriceTarget.dong) }
    LaunchedEffect(dong) {
        st = null
        runCatching { Repo.sgg(PriceTarget.sgg) }.onSuccess { d ->
            dongs = d.dongs
            st = Judge.stats(d, dong)
        }.onFailure { failed = true }
    }
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar(PriceTarget.title + " 시세", onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            val s = st
            when {
                failed -> ErrorBox("데이터를 불러오지 못했어요.")
                s == null -> Loading()
                else -> {
                    CardBox(padding = androidx.compose.foundation.layout.PaddingValues(18.dp)) {
                        Text((dong ?: "구 전체") + " · 원룸(7평 이하) · 보증금 2천 이하", style = SubStyle)
                        val uMed = PriceTarget.univ?.let { Repo.medianOf(it) }
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(if (s.p50.isNaN()) "-" else "${(if (dong == null && uMed != null) uMed.toDouble() else s.p50).roundToInt()}", fontSize = 40.sp, fontWeight = FontWeight.Black, color = C.Ink)
                            Text("만원", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(start = 4.dp, bottom = 8.dp))
                            Spacer(Modifier.weight(1f))
                            Text("거래 ${"%,d".format(s.n)}건", style = SubStyle, modifier = Modifier.padding(bottom = 10.dp))
                        }
                        if (!s.p25.isNaN()) Text("가운데 절반이 ${s.p25.roundToInt()}~${s.p75.roundToInt()}만원 사이예요", fontSize = 14.sp, color = C.Ink)
                    }
                    if (s.byType.isNotEmpty()) CardBox {
                        Text("집 종류별 중간 월세", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                        val mx = s.byType.maxOf { it.second }
                        s.byType.forEach { (n, v) ->
                            Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(n, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.width(92.dp))
                                Box(Modifier.weight(1f).height(12.dp).clip(RoundedCornerShape(6.dp)).background(C.Track)) {
                                    Box(Modifier.fillMaxHeight().fillMaxWidth((v / mx).toFloat()).clip(RoundedCornerShape(6.dp)).background(C.Brand))
                                }
                                Text("${v.roundToInt()}만", fontSize = 15.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(start = 10.dp))
                            }
                        }
                    }
                    if (dongs.size > 1) {
                        Text("동네별로 보기", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Pill("구 전체", dong == null, dark = true) { dong = null }
                            dongs.take(40).forEach { d -> Pill(d, dong == d, dark = true) { dong = d } }
                        }
                    }
                    Text("국토교통부 전월세 실거래가 · 신규 월세 계약 기준", style = SubStyle, fontSize = 12.sp)
                }
            }
        }
        Row(Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 20.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            SecondaryButton("이 근처 방 비교", Modifier.weight(1f), onClick = onCompare)
            PrimaryButton("🗺 지도에서 매물 찾기", Modifier.weight(1.4f), onClick = onMap)
        }
    }
}

/** 시세 종류 고르기: 크게, 아이콘과 함께 (🎓 학교별 · 🏘 동네별 · 🚇 역 주변) */
@Composable
private fun PriceKindTabs(selected: Int, onSelect: (Int) -> Unit) {
    val items = listOf("🎓" to "학교별", "🏘" to "동네별", "🚇" to "역 주변")
    Row(Modifier.padding(horizontal = 20.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items.forEachIndexed { i, (icon, label) ->
            val on = i == selected
            Column(
                Modifier.weight(1f).height(68.dp).clip(RoundedCornerShape(16.dp))
                    .background(if (on) C.Ink else Color.White).clickable { onSelect(i) },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center
            ) {
                Text(icon, fontSize = 22.sp)
                Text(label, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = if (on) Color.White else C.Ink, modifier = Modifier.padding(top = 2.dp))
            }
        }
    }
}

@Composable
private fun StationWeb() {
    var loading by remember { mutableStateOf(true) }
    Box(Modifier.fillMaxSize()) {
    AndroidView(
        modifier = Modifier.fillMaxSize().padding(top = 8.dp),
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                // 앱 안에서는 웹 페이지 맨 위 머리글(로고·제목·홈 버튼)을 감춘다
                webViewClient = object : WebViewClient() {
                    // 「판정하기」(/?…from=station)는 앱의 비교 화면으로
                    override fun shouldOverrideUrlLoading(v: WebView, req: android.webkit.WebResourceRequest): Boolean = CompareStart.fromUrl(req.url)
                    override fun onPageFinished(v: WebView, url: String?) {
                        v.evaluateJavascript(APP_WEB_CSS, null)
                        loading = false
                    }
                }
                loadUrl(Api.BASE + "/station/")
            }
        }
    )
    if (loading) Loading("역 시세를 불러오는 중…")
    }
}


/** 검색어에 맞는 동 (지역 칩 안에서 먼저, 없으면 전국) */
fun dongHits(q: String, region: String): List<Pair<Sgg, String>> {
    val t = q.trim().removeSuffix("동").ifBlank { return emptyList() }
    fun pick(all: Boolean) = Repo.sggs.filter { all || region.isEmpty() || it.code.startsWith(region) }
        .flatMap { s -> s.dongs.filter { d -> d.contains(t) }.map { s to it } }
        .sortedWith(compareBy({ !it.second.startsWith(t) }, { -it.first.n }))
    return pick(false).ifEmpty { pick(true) }.take(60)
}

@Composable
fun ColumnScope.DongHitList(q: String, region: String, onOpen: () -> Unit, onMap: (String, String) -> Unit) {
    val hits = dongHits(q, region)
    LazyColumn(Modifier.weight(1f).padding(horizontal = 20.dp)) {
        itemsIndexed(hits) { _, (s, d) ->
            Row(
                Modifier.fillMaxWidth().background(Color.White).clickable { onMap("${s.name} $d", d) }.padding(start = 16.dp, top = 12.dp, bottom = 12.dp, end = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f)) {
                    Text(d, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                    Text(s.name + " · 누르면 지도로", style = SubStyle)
                }
                Text("🗺 지도", color = C.BrandInk, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { onMap("${s.name} $d", d) }.padding(8.dp))
                Text("시세", color = C.Sub, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable {
                    PriceTarget.title = "${s.short} $d"; PriceTarget.sgg = s.code; PriceTarget.dong = d; PriceTarget.univ = null
                    PriceTarget.web = if (s.code.startsWith("11")) "/dong/" + android.net.Uri.encode("서울-${s.short}-$d") + "/" else null; onOpen()
                }.padding(8.dp))
            }
            HorizontalDivider(color = C.Track)
        }
    }
}
