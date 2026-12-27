package com.wolsegak.app.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.TaskAlt
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Judge
import com.wolsegak.app.data.Repo
import com.wolsegak.app.data.Store
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.URL

@Composable
fun RemoteImage(url: String, modifier: Modifier) {
    var bmp by remember(url) { mutableStateOf<Bitmap?>(null) }
    LaunchedEffect(url) {
        bmp = withContext(Dispatchers.IO) { runCatching { URL(url).openStream().use { BitmapFactory.decodeStream(it) } }.getOrNull() }
    }
    Box(modifier.background(C.Line)) {
        bmp?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
    }
}

// ---------- 앱 안 웹 화면 (지도·로그인·글쓰기·가이드 본문) ----------
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebScreen(title: String, url: String, onBack: () -> Unit, showBar: Boolean = true, bottom: (@Composable () -> Unit)? = null) {
    var web by remember { mutableStateOf<WebView?>(null) }
    var progress by remember { mutableIntStateOf(0) }
    BackHandler { val w = web; if (w != null && w.canGoBack()) w.goBack() else onBack() }
    Column(Modifier.fillMaxSize().background(C.Bg).then(if (showBar) Modifier else Modifier.statusBarsPadding())) {
        if (showBar) BackBar(title, { val w = web; if (w != null && w.canGoBack()) w.goBack() else onBack() }) {
            IconButton(onClick = onBack) { Icon(Icons.Filled.Close, "닫기", tint = C.Ink) }
        }
        if (progress in 1..99) LinearProgressIndicator(progress = { progress / 100f }, color = C.Brand, trackColor = C.Line, modifier = Modifier.fillMaxWidth().height(2.dp))
        AndroidView(
            modifier = Modifier.weight(1f).fillMaxWidth(),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.setGeolocationEnabled(true)
                    settings.userAgentString = settings.userAgentString + " WolsegakApp/2"
                    CookieManager.getInstance().setAcceptCookie(true)
                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
                    webChromeClient = object : android.webkit.WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, p: Int) { progress = p }
                        override fun onGeolocationPermissionsShowPrompt(origin: String?, cb: android.webkit.GeolocationPermissions.Callback?) { cb?.invoke(origin, true, false) }
                    }
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                            val u = req.url
                            val host = u.host ?: ""
                            // 웹(역 시세 등)의 「판정하기」는 앱의 비교 화면으로
                            if (com.wolsegak.app.ui.CompareStart.fromUrl(u)) return true
                            // 월세각·카카오 로그인은 앱 안에서, 그 밖의 사이트·전화·카톡 링크는 밖에서 연다
                            if (u.scheme == "https" && (host.endsWith("wolsegak.com") || host.endsWith("kakao.com") || host.endsWith("naver.com") || host.endsWith("accounts.google.com") || host.endsWith("daum.net"))) return false
                            runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, u)) }
                            return true
                        }
                        override fun onPageFinished(view: WebView?, url: String?) {
                            CookieManager.getInstance().flush()
                            // 앱 안에서는 웹의 머리글·바닥글을 감춰 앱 화면처럼 보이게 한다 (제목·뒤로는 앱이 맡음)
                            view?.evaluateJavascript(APP_WEB_CSS, null)
                        }
                    }
                    loadUrl(url)
                    web = this
                }
            }
        )
        bottom?.invoke()
    }
}

// ---------- MY ----------
@Composable
fun MyScreen(store: Store, openWeb: (String, String) -> Unit, go: (String) -> Unit, onRecent: (Store.Saved) -> Unit) {
    var me by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(Unit) { me = Repo.me() }
    val recent = remember { store.recent() }
    Column(Modifier.fillMaxSize().background(C.Bg).verticalScroll(rememberScrollState())) {
        BigTitle("MY")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            CardBox(onClick = { if (me == null) go("login") else openWeb("마이페이지", Api.BASE + "/me/") }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.size(48.dp).clip(CircleShape).background(C.Track), contentAlignment = Alignment.Center) { Icon(Icons.Filled.Person, null, tint = C.Sub) }
                    Column(Modifier.weight(1f)) {
                        val m = me
                        Text(if (m == null) "로그인하고 기록 지키기" else (m.optString("nickname").ifBlank { "월세각 회원" } + "님"), fontWeight = FontWeight.Bold, fontSize = 16.sp, color = C.Ink)
                        Text(if (m == null) "비교 기록 · 관심 방이 폰을 바꿔도 남아요" else "마이페이지 · 내 글 · 알림 설정", style = SubStyle)
                    }
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = C.Sub)
                }
            }
            Text("자취 도구", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(top = 4.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Tool(Modifier.weight(1f), Icons.Filled.TaskAlt, "입주 체크리스트") { go("checklist") }
                Tool(Modifier.weight(1f), Icons.Filled.Description, "계약 가이드") { go("guide") }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Tool(Modifier.weight(1f), Icons.Filled.Star, "청년 첫 독립 도우미") { go("youth") }
                Tool(Modifier.weight(1f), Icons.Filled.Map, "내 조건 지도") { openWeb("내 조건 지도", Api.BASE + "/me/map/") }
            }
            CardBox {
                Text("최근 비교", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                if (recent.isEmpty()) Text("아직 비교한 방이 없어요 · 첫 방 비교해 보기 →", style = SubStyle, color = C.BrandInk, modifier = Modifier.padding(top = 8.dp).clickable { go("compare") })
                recent.take(5).forEach { s ->
                    val lv = runCatching { Judge.Level.valueOf(s.level) }.getOrDefault(Judge.Level.NONE)
                    val (fg, bg) = levelColors(lv)
                    Row(Modifier.fillMaxWidth().clickable { onRecent(s) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Badge(lv.label, fg, bg)
                        Text("${s.place} · ${Judge.won(s.dep)} / ${s.rent}", fontSize = 14.sp, color = C.Ink, modifier = Modifier.weight(1f))
                    }
                }
            }
            CardBox(padding = PaddingValues(0.dp)) {
                listOf("업데이트 소식" to "/updates/", "이용약관" to "/terms/", "개인정보처리방침" to "/privacy/").forEachIndexed { i, (t, p) ->
                    if (i > 0) HorizontalDivider(color = C.Track)
                    Row(Modifier.fillMaxWidth().heightIn(min = 52.dp).clickable { openWeb(t, Api.BASE + p) }.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(t, fontSize = 15.sp, color = C.Ink, modifier = Modifier.weight(1f)); Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = C.Sub)
                    }
                }
            }
            Text("월세각 2.0 · 이티컴퍼니 · 데이터 ${Repo.updated.ifBlank { "-" }}", style = SubStyle, fontSize = 12.sp, modifier = Modifier.padding(vertical = 12.dp))
        }
    }
}

@Composable
private fun Tool(m: Modifier, icon: ImageVector, label: String, onClick: () -> Unit) {
    CardBox(m.heightIn(min = 88.dp), padding = PaddingValues(14.dp), onClick = onClick) {
        Box(Modifier.size(36.dp).clip(RoundedCornerShape(11.dp)).background(C.Soft), contentAlignment = Alignment.Center) { Icon(icon, null, tint = C.BrandInk, modifier = Modifier.size(20.dp)) }
        Text(label, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = C.Ink, modifier = Modifier.padding(top = 8.dp))
    }
}

// ---------- 로그인 ----------
@Composable
fun LoginScreen(onBack: () -> Unit, openWeb: (String, String) -> Unit, onEmail: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("", onBack)
        Column(Modifier.weight(1f).padding(horizontal = 28.dp, vertical = 16.dp)) {
            androidx.compose.foundation.Image(androidx.compose.ui.res.painterResource(com.wolsegak.app.R.drawable.logo), null, Modifier.size(56.dp).clip(RoundedCornerShape(18.dp)))
            Text("로그인하면\n기록이 사라지지 않아요", fontSize = 26.sp, lineHeight = 34.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(top = 20.dp))
            listOf("비교 기록 · 관심 방 저장", "동네 리뷰 · 방 넘겨요 글쓰기", "원하는 조건의 방 알림").forEach {
                Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Filled.Check, null, tint = C.Good, modifier = Modifier.size(18.dp)); Text(it, fontSize = 15.sp, color = C.Ink)
                }
            }
        }
        Column(Modifier.navigationBarsPadding().padding(horizontal = 24.dp, vertical = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            LoginBtn("카카오로 시작하기", Color(0xFFFEE500), Color(0xFF191600)) { openWeb("카카오 로그인", Api.BASE + "/api/auth/kakao?next=/me/") }
            LoginBtn("네이버로 시작하기", Color(0xFF03C75A), Color.White) { openWeb("네이버 로그인", Api.BASE + "/api/auth/naver?next=/me/") }
            LoginBtn("Google로 시작하기", Color.White, C.Ink, border = true) { openExternal(ctx, Api.BASE + "/api/auth/google?app=1") } // Google은 앱 안 웹뷰 로그인을 막아서 브라우저로 연다
            LoginBtn("이메일로 시작하기", Color.White, C.Ink, border = true) { onEmail() }
            Text("시작하면 이용약관과 개인정보처리방침에 동의하게 돼요", style = SubStyle, fontSize = 12.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
        }
    }
}

@Composable
private fun LoginBtn(t: String, bg: Color, fg: Color, border: Boolean = false, onClick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Box(
        Modifier.fillMaxWidth().height(54.dp).clip(shape).background(bg)
            .then(if (border) Modifier.border(1.5.dp, C.Line, shape) else Modifier).clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) { Text(t, color = fg, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
}

// ---------- 입주 체크리스트 ----------
private val CHECKS = listOf(
    "계약 직후 · 안전" to listOf(
        "s1" to ("전입신고 · 확정일자" to "계약 직후 주민센터나 정부24에서"),
        "s2" to ("현관 도어락 비밀번호 바꾸기" to "이전 세입자 번호 그대로인지 확인"),
        "s3" to ("창문 잠금장치 점검" to "저층이면 방범창도 확인"),
        "s4" to ("화재경보기 · 소화기 위치" to "작동 버튼 한 번 눌러 보기"),
        "s5" to ("집 상태 사진 찍어 두기" to "벽지·바닥 흠집은 퇴실 분쟁 대비"),
        "s6" to ("가스 · 전기 명의 변경" to "도시가스 고객센터에 전화")
    ),
    "입주 날" to listOf(
        "d1" to ("샤워기 필터 · 수압 확인" to "녹물이 나오면 집주인에게 바로"),
        "d2" to ("멀티탭 · 전구" to "콘센트 위치 먼저 보기"),
        "d3" to ("인터넷 설치 예약" to "입주 2~3일 전에 미리")
    ),
    "첫 주" to listOf(
        "w1" to ("암막커튼" to "해 드는 방향 확인 후"),
        "w2" to ("제습기 또는 제습제" to "반지하·북향 방이면 필수")
    )
)

@Composable
fun ChecklistScreen(store: Store, onBack: () -> Unit, openWeb: (String, String) -> Unit) {
    var on by remember { mutableStateOf(store.checked()) }
    var tab by remember { mutableIntStateOf(0) }
    val all = CHECKS.flatMap { it.second }
    val done = all.count { it.first in on }
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("입주 체크리스트", onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            CardBox {
                Text("$done / ${all.size} 완료", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                LinearProgressIndicator(progress = { done / all.size.toFloat() }, color = C.Brand, trackColor = C.Track, modifier = Modifier.padding(vertical = 8.dp).fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)))
                Text("체크한 건 이 폰에 저장돼요", style = SubStyle)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { CHECKS.forEachIndexed { i, (t, _) -> Pill(t, tab == i, dark = true) { tab = i } } }
            CHECKS[tab].second.forEach { (id, p) ->
                val c = id in on
                CardBox(padding = PaddingValues(14.dp), onClick = { on = if (c) on - id else on + id; store.setChecked(on) }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(26.dp).clip(RoundedCornerShape(8.dp)).background(if (c) C.Brand else C.Line), contentAlignment = Alignment.Center) {
                            if (c) Icon(Icons.Filled.Check, "완료", tint = Color.White, modifier = Modifier.size(18.dp))
                        }
                        Column {
                            Text(p.first, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = if (c) C.Sub else C.Ink)
                            Text(p.second, style = SubStyle)
                        }
                    }
                }
            }
            Text("방 문제별 해결템 · 예산별 묶음 보기 →", color = C.BrandInk, fontWeight = FontWeight.Bold, fontSize = 14.sp,
                modifier = Modifier.clickable { openWeb("입주 체크리스트", Api.BASE + "/checklist/") }.padding(vertical = 14.dp))
        }
    }
}

// ---------- 계약 가이드 ----------
private val GUIDES = listOf(
    Triple("전월세 계약 가이드", "계약 전 · 계약 날 · 입주 후 꼭 할 일", "lease"),
    Triple("자취 첫 달 비용 총정리", "보증금 말고 얼마가 더 들까", "first-month-cost"),
    Triple("이 월세 비싼 걸까", "실거래 중간값으로 보는 법", "how-to-judge"),
    Triple("원룸 관리비 포함 항목 확인법", "월세보다 먼저 총액을 보세요", "maintenance-fee"),
    Triple("전월세 보증보험, 이것만 알면 돼요", "보증금을 지키는 첫 단계", "deposit"),
    Triple("보증금 올리면 월세 얼마나 줄까", "전월세 전환 계산법", "deposit-conversion"),
    Triple("원룸 중개수수료 계산법", "보증금·월세별 복비 상한표", "brokerage-fee"),
    Triple("기숙사 떨어지면 어디서 살까", "원룸·셰어하우스·고시원 비교", "dorm-rejected"),
    Triple("서울 대학가 원룸 월세 순위", "학교별 중간 월세", "seoul-ranking"),
    Triple("집 종류 구분 안내", "다가구·다세대·오피스텔", "types")
)

@Composable
fun GuideScreen(onBack: () -> Unit, openWeb: (String, String) -> Unit) {
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("계약 가이드", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GUIDES.forEach { (t, s, slug) ->
                CardBox(onClick = { openWeb(t, Api.BASE + "/guide/$slug/") }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) { Text(t, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink); Text(s, style = SubStyle) }
                        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = C.Sub)
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

// ---------- 청년 첫 독립 도우미 ----------
private val YREG = listOf("서울" to "11", "경기" to "41", "인천" to "28", "부산" to "26", "대구" to "27", "대전" to "30", "광주" to "29")

@Composable
fun YouthScreen(onBack: () -> Unit, openWeb: (String, String) -> Unit, go: (String) -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var region by remember { mutableStateOf("11") }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    var failed by remember { mutableStateOf(false) }
    LaunchedEffect(region) {
        list = null; failed = false
        runCatching { Api.arr("/api/youth-notices?region=$region") }
            .onSuccess { a -> list = (0 until a.length()).map { a.getJSONObject(it) } }.onFailure { failed = true }
    }
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("청년 첫 독립 도우미", onBack)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.Soft).padding(18.dp)) {
                Text("첫 독립, 순서대로\n하나씩 챙겨요", fontSize = 20.sp, lineHeight = 27.sp, fontWeight = FontWeight.Black, color = C.Ink)
                Text("공공임대 공고 → 월세 비교 → 지원 제도 → 계약 준비", style = SubStyle, modifier = Modifier.padding(top = 6.dp))
            }
            Step(1, "신청할 집", "LH 청년 매입임대 · 행복주택 모집 공고")
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                YREG.forEach { (n, c) -> Pill(n, region == c, dark = true) { region = c } }
            }
            val l = list
            when {
                failed -> ErrorBox("공고를 불러오지 못했어요.")
                l == null -> Loading()
                l.isEmpty() -> ErrorBox("지금 이 지역 공고가 없어요.")
                else -> l.take(8).forEach { n ->
                    CardBox(onClick = { openExternal(ctx, n.optString("url")) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Badge(n.optString("status").ifBlank { "공고" }, C.BrandInk, C.Soft)
                            Text(n.optString("region"), style = SubStyle)
                        }
                        Text(n.optString("title"), fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink, modifier = Modifier.padding(top = 6.dp))
                        Text("게시 ${n.optString("posted")} · 마감 ${n.optString("end")}", style = SubStyle)
                    }
                }
            }
            Step(2, "비교할 월세", "공공임대와 주변 원룸 실거래 월세를 비교해요", "월세 비교하기") { go("compare") }
            Step(3, "받을 수 있는 지원", "청년 월세 지원 · 전월세 대출 등 조건에 맞는 제도", "자세히 보기") { openWeb("청년 첫 독립 도우미", Api.BASE + "/youth/") }
            Step(4, "계약 준비", "확정일자 · 보증보험 · 전입신고까지 챙겨요", "체크리스트 열기") { go("checklist") }
            Spacer(Modifier.height(16.dp))
        }
    }
}

@Composable
private fun Step(n: Int, t: String, s: String, cta: String? = null, onClick: (() -> Unit)? = null) {
    CardBox(onClick = onClick) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(30.dp).clip(CircleShape).background(C.Ink), contentAlignment = Alignment.Center) { Text("$n", color = Color.White, fontWeight = FontWeight.Black) }
            Column {
                Text(t, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink)
                Text(s, style = SubStyle, lineHeight = 19.sp, modifier = Modifier.padding(top = 2.dp))
                if (cta != null) Text("$cta →", color = C.BrandInk, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
}

// ---------- 처음 시작 ----------
@Composable
fun OnboardingScreen(onStart: () -> Unit, onLogin: () -> Unit) {
    Column(Modifier.fillMaxSize().background(C.Bg).padding(horizontal = 28.dp)) {
        Spacer(Modifier.height(96.dp))
        Box(Modifier.size(64.dp).clip(RoundedCornerShape(20.dp)).background(C.BrandBtn), contentAlignment = Alignment.Center) { Text("각", color = Color.White, fontWeight = FontWeight.Black, fontSize = 30.sp) }
        Text("이 월세,\n각 나오나?", fontSize = 32.sp, lineHeight = 40.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(top = 24.dp))
        Text("대학가 · 사회초년생 자취방 월세를\n국토부 실거래가로 판정해 드려요", fontSize = 16.sp, lineHeight = 25.sp, color = C.Sub, modifier = Modifier.padding(top = 12.dp))
        Spacer(Modifier.height(32.dp))
        listOf("대화하듯 답하면 30초 만에 판정", "집 주변 동선 · CCTV 한눈에", "동네 리뷰 · 방 넘겨요까지").forEach {
            Row(Modifier.padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(10.dp).clip(CircleShape).background(C.Brand)); Text(it, fontSize = 15.sp, color = C.Ink, fontWeight = FontWeight.Medium)
            }
        }
        Spacer(Modifier.weight(1f))
        PrimaryButton("시작하기", onClick = onStart)
        Text("이미 계정이 있어요 · 로그인", color = C.Sub, fontSize = 15.sp, modifier = Modifier.align(Alignment.CenterHorizontally).clickable(onClick = onLogin).navigationBarsPadding().padding(16.dp))
    }
}

fun openExternal(ctx: android.content.Context, url: String) { runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } }

/** 앱 안 웹 화면 공통 손질: 머리글·바닥글 감춤, 버튼 누르는 영역 넓힘 */
const val APP_WEB_CSS = "if(!/appmap=1/.test(location.search)&&!document.getElementById('wsgAppCss')){var s=document.createElement('style');s.id='wsgAppCss';s.textContent='body>header,header:first-of-type,footer,#umapWrap{display:none!important}button,.chip,.btn{min-height:40px}';document.head.appendChild(s)}"
