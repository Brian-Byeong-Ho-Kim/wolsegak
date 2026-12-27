package com.wolsegak.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wolsegak.app.data.Ask
import com.wolsegak.app.data.Judge
import com.wolsegak.app.data.Listing
import com.wolsegak.app.data.Repo
import com.wolsegak.app.data.Store
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** 비교 결과를 화면 사이에 넘기는 곳 */
object Session {
    var result by mutableStateOf<Judge.Result?>(null)
}

/** 시세 화면의 「이 근처 방 비교하기」: 위치를 정해 둔 채로 비교를 시작한다 */
object CompareStart {
    var sgg: String? = null; var dong: String? = null; var label = ""
    var dep: Double? = null; var rent: Double? = null; var fee: Double? = null
    var token by mutableStateOf(0)
    fun set(sgg: String, dong: String?, label: String) { this.sgg = sgg; this.dong = dong; this.label = label; dep = null; rent = null; fee = null; token++ }

    /** 웹 「판정하기」 주소(/?s=구코드&d=동&dep=&rent=&fee=&stn=역&from=station) → 앱 비교. 해당하면 true */
    fun fromUrl(u: android.net.Uri): Boolean {
        if ((u.host ?: "").endsWith("wolsegak.com").not() || !(u.path.isNullOrEmpty() || u.path == "/")) return false
        if (u.getQueryParameter("from") == null) return false
        val s = u.getQueryParameter("s")?.split(",")?.firstOrNull() ?: return false
        val ds = u.getQueryParameter("d")?.split(",")
        val stn = u.getQueryParameter("stn")
        sgg = s; dong = if (ds != null && ds.size == 1) ds[0] else null
        label = if (stn != null) "$stn 주변" else ds?.firstOrNull() ?: "이 지역"
        dep = u.getQueryParameter("dep")?.toDoubleOrNull(); rent = u.getQueryParameter("rent")?.toDoubleOrNull(); fee = u.getQueryParameter("fee")?.toDoubleOrNull()
        token++
        return true
    }
}

private data class Msg(val bot: Boolean, val text: String)
private data class Chip(val label: String, val alt: Boolean = false, val run: () -> Unit)

private enum class Step(val n: Int) { WHERE(1), DEP(2), RENT(3), SIZE(4), FEE(5), WORKING(5) }

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CompareScreen(store: Store, onResult: () -> Unit) {
    val scope = rememberCoroutineScope()
    val msgs = remember { mutableStateListOf<Msg>() }
    var chips by remember { mutableStateOf<List<Chip>>(emptyList()) }
    var step by remember { mutableStateOf(Step.WHERE) }
    var input by remember { mutableStateOf("") }
    val list = rememberLazyListState()

    // 대화 상태
    var sgg by remember { mutableStateOf<String?>(null) }
    var dong by remember { mutableStateOf<String?>(null) }
    var place by remember { mutableStateOf("") }
    var dep by remember { mutableStateOf(0.0) }
    var rent by remember { mutableStateOf(0.0) }
    var area by remember { mutableStateOf<Double?>(null) }
    var hasDep by remember { mutableStateOf(false) }
    var hasRent by remember { mutableStateOf(false) }
    var fee by remember { mutableStateOf<Double?>(null) }

    fun bot(t: String) { msgs += Msg(true, t) }
    fun me(t: String) { msgs += Msg(false, t) }

    lateinit var askWhere: () -> Unit
    lateinit var askDep: () -> Unit
    lateinit var askRent: () -> Unit
    lateinit var askSize: () -> Unit
    lateinit var askFee: () -> Unit
    lateinit var finish: (Double?) -> Unit
    lateinit var next: () -> Unit
    lateinit var converse: (String) -> Unit

    askWhere = {
        step = Step.WHERE
        bot("어떤 방인지 편하게 물어보세요.\n예) 신림역 근처 500에 45 원룸 비싸?\n직방·다방 매물 링크를 붙여 넣어도 돼요.")
        chips = listOf("신림역 500에 45", "건대 1000에 60 투룸", "숙대 300에 50").map { s -> Chip(s) { input = ""; converse(s) } }
    }
    askDep = {
        step = Step.DEP
        bot("보증금은 얼마예요? (만원)")
        chips = listOf("200", "300", "500", "1천", "2천").map { x -> Chip(x) { me(x); dep = Judge.money(x)!!; hasDep = true; next() } }
    }
    askRent = {
        step = Step.RENT
        bot("월세는 얼마예요? (만원, 관리비 빼고)")
        chips = listOf("30", "40", "45", "50", "60").map { x -> Chip(x) { me(x); rent = x.toDouble(); hasRent = true; next() } }
    }
    askSize = {
        step = Step.SIZE
        bot("방 크기를 알아요? 모르면 원룸 기준으로 비교해요.")
        chips = listOf(
            Chip("원룸 (~7평)") { me("원룸"); area = null; askFee() },
            Chip("투룸 (8~12평)") { me("투룸"); area = 33.0; askFee() },
            Chip("몰라요", alt = true) { me("몰라요"); area = null; askFee() }
        )
    }
    askFee = {
        step = Step.FEE
        bot("관리비는 얼마예요? (만원) 판정은 월세로 하고, 월세+관리비 실제 부담을 따로 알려 드려요.")
        chips = listOf("0", "5", "7", "10", "15").map { x -> Chip(if (x == "0") "없음" else x) { me(if (x == "0") "없음" else x + "만원"); finish(x.toDouble()) } } +
            Chip("몰라요", alt = true) { me("몰라요"); finish(null) }
    }
    // 아직 모르는 것만 묻고, 위치·보증금·월세가 있으면 바로 판정한다 (크기·관리비는 말해 주면 반영)
    next = {
        when {
            sgg == null -> { step = Step.WHERE; chips = emptyList(); bot("어느 학교나 동네, 역 근처예요?") }
            !hasDep -> askDep()
            !hasRent -> askRent()
            else -> finish(fee)
        }
    }
    finish = { f ->
        step = Step.WORKING
        chips = emptyList()
        bot("실거래와 비교하는 중이에요…")
        scope.launch {
            runCatching {
                val data = Repo.sgg(sgg!!)
                Judge.run(data, Judge.Input(sgg!!, dong, place, dep, rent, f, area))
            }.onSuccess { r ->
                Session.result = r
                store.addRecent(Store.Saved(r.level.label, r.level.name, place, dep.toInt(), rent.toInt(), System.currentTimeMillis()))
                delay(250)
                onResult()
                bot("「월세 50이면?」「관리비 7」「투룸이면?」처럼 이어서 물어보면 다시 비교해 드려요.")
                chips = listOf(Chip("결과 다시 보기") { onResult() }, Chip("다른 방 비교", alt = true) { msgs.clear(); sgg = null; dong = null; place = ""; hasDep = false; hasRent = false; fee = null; area = null; askWhere() })
            }.onFailure {
                bot("데이터를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.")
                chips = listOf(Chip("다시 시도") { finish(f) })
            }
        }
    }

    // 편하게 적은 문장: 뽑아낸 것은 채우고(앞서 말한 조건은 그대로 두고), 모르는 것만 묻는다
    converse = { t ->
        me(t)
        scope.launch {
            runCatching { Repo.ensureGeo() }
            val g = Ask.understand(t)
            when {
                g.reset -> { msgs.clear(); sgg = null; dong = null; place = ""; hasDep = false; hasRent = false; fee = null; area = null; askWhere(); return@launch }
                g.jeonse -> { bot("전세는 아직 앱에서 비교하지 못해요. 웹(wolsegak.com)에서 확인해 주세요."); return@launch }
            }
            val got = mutableListOf<String>()
            g.place?.let { sgg = it.sgg; dong = it.dong; place = it.label; got += "📍 ${it.label}" }
            g.dep?.let { dep = it; hasDep = true; got += "보증금 ${Judge.won(it.toInt())}" }
            g.rent?.let { rent = it; hasRent = true; got += "월세 ${it.toInt()}만원" }
            g.fee?.let { fee = it; got += if (it == 0.0) "관리비 없음" else "관리비 ${it}만원" }
            g.area?.let { area = it; got += "약 ${Math.round(it / 3.3058)}평" }
            if (g.oneRoom && g.area == null) { area = null; got += "원룸" }
            if (got.isEmpty() && g.bare != null) {
                val v = g.bare
                when (step) {
                    Step.DEP -> { dep = v; hasDep = true }
                    Step.FEE -> { fee = v }
                    Step.SIZE -> { area = v * 3.3058 }
                    else -> if (hasDep || step == Step.RENT) { rent = v; hasRent = true } else { dep = v; hasDep = true }
                }
            } else if (got.isEmpty() && g.choices.isEmpty()) {
                bot("말씀을 잘 이해하지 못했어요. 이렇게 물어보세요.\n· 신림역 근처 500에 45 원룸 비싸?\n· 건대 보증금 1000 월세 60\n· 그럼 월세 50이면?")
                if (sgg == null) chips = listOf("신림역 500에 45", "건대 1000에 60 투룸").map { s -> Chip(s) { converse(s) } }
                return@launch
            } else if (got.isNotEmpty()) bot(got.joinToString(" · ") + "로 볼게요.")
            if (g.place == null && g.choices.size > 1) {
                bot("어느 학교예요?")
                chips = g.choices.map { c -> Chip(c.label) { me(c.label); sgg = c.sgg; dong = c.dong; place = c.label; next() } }
                return@launch
            }
            next()
        }
    }

    // 매물 링크·공유 문구: 읽은 값은 채우고, 못 읽은 것만 이어서 묻는다
    fun fromLink(t: String) {
        me(t)
        val url = Listing.link(t)
        scope.launch {
            var text = t
            if (url != null) {
                if (Listing.isNaver(url)) { bot("네이버 부동산 링크는 가격·위치를 읽을 수 없어요. 보증금·월세를 직접 알려 주세요."); if (step == Step.WHERE) askWhere(); return@launch }
                bot("링크를 읽는 중이에요…")
                val pv = Listing.preview(url)
                if (pv.isFailure) { bot((pv.exceptionOrNull()?.message ?: "링크를 읽지 못했어요") + " 직접 알려 주세요."); if (step == Step.WHERE) askWhere(); return@launch }
                text = t.replace(url, " ") + " " + pv.getOrNull().orEmpty()
            }
            runCatching { Repo.ensureIndex() }
            val r = Listing.parse(text)
            val a = Repo.searchArea(r.text)
            val got = mutableListOf<String>()
            if (a != null) { sgg = a.first.code; dong = a.second; place = a.first.short + (a.second?.let { " $it" } ?: ""); got += "📍 $place" }
            r.dep?.let { dep = it; hasDep = true; got += "보증금 ${Judge.won(it.toInt())}" }
            if (r.jeonse) { bot("전세는 아직 앱에서 비교하지 못해요. 웹에서 확인해 주세요."); return@launch }
            r.rent?.let { rent = it; hasRent = true; got += "월세 ${it.toInt()}만원" }
            r.area?.let { area = it; got += "${it}㎡" }
            r.fee?.let { got += "관리비 ${it}만원" }
            bot(if (got.isEmpty()) "링크에서 조건을 읽지 못했어요. 하나씩 여쭤볼게요." else "읽은 내용: " + got.joinToString(" · "))
            when {
                a == null -> { bot("위치는 링크에 없어서 직접 알려 주세요."); step = Step.WHERE; chips = emptyList() }
                r.dep == null -> askDep()
                r.rent == null -> askRent()
                r.fee != null -> finish(r.fee)
                r.area == null -> askSize()
                else -> askFee()
            }
        }
    }

    fun submit() {
        val t = input.trim(); if (t.isEmpty()) return
        input = ""
        if (Listing.link(t) != null) { fromLink(t); return }
        converse(t)
    }

    LaunchedEffect(Unit) {
        runCatching { Repo.ensureIndex() }
        if (msgs.isEmpty() && CompareStart.sgg == null) {
            askWhere()
        }
    }
    LaunchedEffect(CompareStart.token) {
        val s = CompareStart.sgg ?: return@LaunchedEffect
        CompareStart.sgg = null
        msgs.clear()
        sgg = s; dong = CompareStart.dong; place = CompareStart.label
        val d0 = CompareStart.dep; val r0 = CompareStart.rent; val f0 = CompareStart.fee
        if (d0 != null && r0 != null && r0 > 0) {
            dep = d0; rent = r0; hasDep = true; hasRent = true
            bot("${CompareStart.label} · 보증금 ${Judge.won(d0.toInt())} · 월세 ${r0.toInt()}만원으로 비교할게요.")
            if (f0 != null) finish(f0) else askSize()
        } else {
            bot("${CompareStart.label} 근처 방을 비교할게요. 내 조건을 알려 주세요.")
            askDep()
        }
    }
    LaunchedEffect(msgs.size, chips) { if (msgs.isNotEmpty()) list.animateScrollToItem(msgs.size) }

    Column(Modifier.fillMaxSize().background(C.Bg).imePadding()) {
        Row(Modifier.statusBarsPadding().fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            androidx.compose.foundation.Image(
                painter = androidx.compose.ui.res.painterResource(com.wolsegak.app.R.drawable.logo),
                contentDescription = null,
                modifier = Modifier.size(36.dp).clip(RoundedCornerShape(11.dp))
            )
            Text("월세각", fontWeight = FontWeight.Black, fontSize = 20.sp, color = C.Ink, modifier = Modifier.padding(start = 10.dp).weight(1f))
            IconButton(onClick = { msgs.clear(); bot("처음부터 다시 볼게요."); askWhere() }) { Icon(Icons.Filled.Refresh, "새로 시작", tint = C.Ink) }
            HomeButton()
        }
        Column(Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) {
            LinearProgressIndicator(
                progress = { step.n / 5f }, color = C.Brand, trackColor = C.Line,
                modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp))
            )
            Text("${step.n} / 5 단계", style = SubStyle, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
            if (step == Step.WHERE) {
                Text("이 방, 비싼 걸까?\n30초면 알려 드려요", fontSize = 28.sp, lineHeight = 36.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(top = 14.dp))
                Text("국토부 실거래가와 비교해 적정 월세를 판정해요", style = SubStyle, fontSize = 14.sp, modifier = Modifier.padding(top = 6.dp))
            }
        }
        LazyColumn(
            state = list, modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(msgs) { m -> Bubble(m) }
            item {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 4.dp)) {
                    chips.forEach { c -> Pill(c.label, on = false, onClick = c.run) }
                }
            }
        }
        Row(
            Modifier.padding(horizontal = 16.dp, vertical = 10.dp).fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Color.White).padding(start = 6.dp, end = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // 📋 클립보드의 직방·다방 링크를 바로 붙여 넣어 판정
            if (step == Step.WHERE) {
                val clip = androidx.compose.ui.platform.LocalClipboardManager.current
                androidx.compose.material3.TextButton(onClick = {
                    val t = clip.getText()?.text?.trim().orEmpty()
                    if (Listing.link(t) != null || Regex("보증금|월세").containsMatchIn(t)) fromLink(t)
                    else bot("복사된 매물 링크가 없어요. 직방·다방 앱에서 「공유 → 링크 복사」 후 다시 눌러 주세요.")
                }) { Text("📋 링크", fontWeight = FontWeight.Bold, color = C.BrandInk) }
            }
            TextField(
                value = input, onValueChange = { input = it }, modifier = Modifier.weight(1f),
                placeholder = { Text(if (step == Step.WHERE) "편하게 질문하거나 매물 링크 붙여넣기" else "직접 입력 (예: 500)", color = C.Sub) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = if (step == Step.WHERE) KeyboardType.Text else KeyboardType.Text, imeAction = ImeAction.Send),
                keyboardActions = KeyboardActions(onSend = { submit() }),
                colors = TextFieldDefaults.colors(
                    focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                    focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent
                )
            )
            IconButton(
                onClick = { submit() }, modifier = Modifier.size(44.dp),
                colors = IconButtonDefaults.iconButtonColors(containerColor = C.BrandBtn, contentColor = Color.White)
            ) { Icon(Icons.AutoMirrored.Filled.Send, "보내기") }
        }
    }
}

private fun handleWhere(
    t: String, me: (String) -> Unit, bot: (String) -> Unit, setChips: (List<Chip>) -> Unit,
    done: (code: String, dong: String?, label: String) -> Unit
) {
    me(t)
    val us = Repo.searchUniv(t)
    if (us.size == 1 || (us.isNotEmpty() && Repo.univExact(us[0], t) && us.drop(1).none { Repo.univExact(it, t) })) {
        val u = us[0]; done(u.sgg, null, u.label); return
    }
    if (us.size > 1) {
        bot("어느 학교예요?")
        setChips(us.take(5).map { u -> Chip(u.label) { done(u.sgg, null, u.label) } })
        return
    }
    val a = Repo.searchArea(t)
    if (a != null) { done(a.first.code, a.second, a.first.short + (a.second?.let { " $it" } ?: "")); return }
    bot("그곳을 찾지 못했어요. \"성균관대\"처럼 학교 이름이나 \"관악구 신림동\"처럼 구·동 이름으로 다시 적어 주세요.")
}

@Composable
private fun Bubble(m: Msg) {
    if (m.bot) {
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.size(30.dp).clip(CircleShape).background(C.Soft), contentAlignment = Alignment.Center) {
                Text("각", color = C.BrandInk, fontWeight = FontWeight.Black, fontSize = 13.sp)
            }
            Text(
                m.text, fontSize = 15.sp, lineHeight = 22.sp, color = C.Ink,
                modifier = Modifier.widthIn(max = 280.dp).clip(RoundedCornerShape(18.dp, 18.dp, 18.dp, 6.dp)).background(Color.White).padding(horizontal = 14.dp, vertical = 11.dp)
            )
        }
    } else {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
            Text(
                m.text, fontSize = 15.sp, color = Color.White, fontWeight = FontWeight.Medium,
                modifier = Modifier.widthIn(max = 280.dp).clip(RoundedCornerShape(18.dp, 18.dp, 6.dp, 18.dp)).background(C.BrandBtn).padding(horizontal = 14.dp, vertical = 11.dp)
            )
        }
    }
}
