package com.wolsegak.app.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Repo
import com.wolsegak.app.data.Sgg
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.Calendar

// ---------- 공통 입력 ----------
@Composable
fun Field(label: String, v: String, ph: String, number: Boolean = false, lines: Int = 1, onChange: (String) -> Unit) {
    Column {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(bottom = 6.dp))
        OutlinedTextField(
            v, onChange, placeholder = { Text(ph, color = C.Sub) }, singleLine = lines == 1, minLines = lines,
            modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(12.dp),
            keyboardOptions = KeyboardOptions(keyboardType = if (number) KeyboardType.Number else KeyboardType.Text),
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = C.Brand, unfocusedBorderColor = C.Line, focusedContainerColor = Color.White, unfocusedContainerColor = Color.White)
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Choice(label: String, opts: List<Pair<String, String>>, sel: Set<String>, onPick: (String) -> Unit) {
    Column {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(bottom = 6.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            opts.forEach { (k, t) -> Pill(t, k in sel) { onPick(k) } }
        }
    }
}

@Composable
private fun Stars(label: String, v: Int, onPick: (Int) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(label, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.weight(1f))
        (1..5).forEach { i ->
            Text(if (i <= v) "★" else "☆", fontSize = 28.sp, color = if (i <= v) Color(0xFFF59E0B) else Color(0xFFD6CBC2),
                modifier = Modifier.clickable { onPick(i) }.padding(horizontal = 3.dp))
        }
    }
}

/** 시·군·구 + 동 고르기 (서버가 목록에 있는 동만 받음) */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlacePicker(onlyPilot: Boolean, sgg: Sgg?, dong: String?, onSgg: (Sgg?) -> Unit, onDong: (String) -> Unit) {
    var q by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { runCatching { Repo.ensureIndex() } }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (sgg == null) {
            Field("동네", q, "예: 종로구 명륜2가, 관악구 신림동") { q = it }
            val hits = if (q.length < 2) emptyList() else Repo.sggs.filter { s ->
                (!onlyPilot || Regex("^(11|28|41)").containsMatchIn(s.code)) && q.split(' ').filter { it.isNotBlank() }.any { t -> s.name.contains(t) || s.dongs.any { it.startsWith(t.removeSuffix("동")) } }
            }.take(6)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                hits.forEach { s -> Pill(s.name, false) { onSgg(s); Repo.searchArea(q)?.second?.let { d -> if (Repo.searchArea(q)?.first?.code == s.code) onDong(d) } } }
            }
            if (onlyPilot) Text("지금은 서울·인천·경기 지역만 올릴 수 있어요", style = SubStyle, fontSize = 12.sp)
        } else {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(sgg.name + (dong?.let { " $it" } ?: ""), fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink, modifier = Modifier.weight(1f))
                Text("바꾸기", color = C.BrandInk, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { onSgg(null) }.padding(8.dp))
            }
            if (dong == null) {
                Text("동을 골라 주세요", style = SubStyle)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    sgg.dongs.sorted().forEach { d -> Pill(d, false) { onDong(d) } }
                }
            }
        }
    }
}

@Composable
private fun FormFrame(title: String, onBack: () -> Unit, msg: String, busy: Boolean, submit: String, onSubmit: () -> Unit, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize().background(C.Bg).imePadding()) {
        BackBar(title, onBack)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            content()
            Spacer(Modifier.height(8.dp))
        }
        if (msg.isNotEmpty()) Text(msg, color = C.Bad, fontSize = 14.sp, modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp))
        PrimaryButton(if (busy) "보내는 중…" else submit, Modifier.navigationBarsPadding().padding(horizontal = 20.dp, vertical = 10.dp), enabled = !busy, onClick = onSubmit)
    }
}

private val TAGS = listOf("역 가까움", "버스 편함", "학교 가까움", "편의점·마트 가까움", "밤길 밝음", "조용함", "언덕 있음", "채광 좋음", "수압 좋음", "방음 약함", "곰팡이·결로", "벌레", "주차 어려움", "외풍·추움", "집주인 친절", "수리 늦음")

// ---------- 동네 리뷰 쓰기 ----------
@Composable
fun ReviewNewScreen(onBack: () -> Unit, onDone: () -> Unit, needLogin: () -> Unit) {
    val scope = rememberCoroutineScope()
    var sgg by remember { mutableStateOf<Sgg?>(null) }
    var dong by remember { mutableStateOf<String?>(null) }
    var kind by remember { mutableStateOf("one") }
    var htype by remember { mutableStateOf("villa") }
    var dep by remember { mutableStateOf("") }; var rent by remember { mutableStateOf("") }; var fee by remember { mutableStateOf("") }
    val thisYear = Calendar.getInstance().get(Calendar.YEAR)
    var year by remember { mutableIntStateOf(thisYear) }
    var rv by remember { mutableIntStateOf(0) }; var rq by remember { mutableIntStateOf(0) }; var rc by remember { mutableIntStateOf(0) }
    val tags = remember { mutableStateListOf<String>() }
    var good by remember { mutableStateOf("") }; var bad by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }

    FormFrame("동네 리뷰 쓰기", onBack, msg, busy, "리뷰 올리기", {
        val s = sgg
        msg = when {
            s == null || dong == null -> "동네를 골라 주세요"
            dep.toIntOrNull() == null || rent.toIntOrNull() == null -> "보증금과 월세를 만원 단위로 적어 주세요 (전세면 월세 0)"
            rv == 0 || rq == 0 || rc == 0 -> "별점 3개를 모두 골라 주세요"
            good.isBlank() && bad.isBlank() -> "좋았던 점이나 아쉬운 점을 한 줄 적어 주세요"
            else -> ""
        }
        if (msg.isNotEmpty() || s == null) return@FormFrame
        busy = true
        scope.launch {
            val b = JSONObject().put("sgg", s.code).put("dong", dong).put("kind", kind).put("htype", htype)
                .put("dep", dep.toInt()).put("rent", rent.toInt()).put("fee", fee.toIntOrNull() ?: "").put("year", year)
                .put("r_value", rv).put("r_quiet", rq).put("r_care", rc).put("good", good.trim()).put("bad", bad.trim()).put("tags", JSONArray(tags.toList()))
            val (code, j) = runCatching { Api.post("/api/reviews", b) }.getOrDefault(0 to JSONObject().put("error", "보내지 못했어요. 인터넷 연결을 확인해 주세요"))
            busy = false
            when {
                code in 200..299 -> onDone()
                code == 401 -> needLogin()
                else -> msg = j.optString("error", "올리지 못했어요")
            }
        }
    }) {
        PlacePicker(false, sgg, dong, { sgg = it; dong = null }, { dong = it })
        Choice("구조", listOf("one" to "원룸", "two" to "투룸 이상"), setOf(kind)) { kind = it }
        Choice("집 종류", listOf("villa" to "빌라·다세대", "off" to "오피스텔", "house" to "주택·다가구", "etc" to "기타"), setOf(htype)) { htype = it }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) { Field("보증금 (만원)", dep, "500", true) { dep = it.filter(Char::isDigit) } }
            Box(Modifier.weight(1f)) { Field("월세 (만원)", rent, "50", true) { rent = it.filter(Char::isDigit) } }
            Box(Modifier.weight(1f)) { Field("관리비", fee, "7", true) { fee = it.filter(Char::isDigit) } }
        }
        Choice("계약한 해", (thisYear downTo thisYear - 5).map { "$it" to "${it}년" }, setOf("$year")) { year = it.toInt() }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Stars("가격 대비 만족", rv) { rv = it }; Stars("조용함", rq) { rq = it }; Stars("관리·집주인", rc) { rc = it }
        }
        Choice("해당하는 것 (6개까지)", TAGS.map { it to it }, tags.toSet()) { t -> if (t in tags) tags.remove(t) else if (tags.size < 6) tags.add(t) }
        Field("좋았던 점", good, "살면서 좋았던 점 (100자)", lines = 2) { good = it.take(100) }
        Field("아쉬운 점", bad, "아쉬웠던 점 (100자)", lines = 2) { bad = it.take(100) }
        Text("리뷰는 다른 사람이 동네를 고를 때 보여요. 집 주소·연락처는 적지 마세요.", style = SubStyle)
    }
}

// ---------- 방 올리기 ----------
private val OPTS = listOf("에어컨", "냉장고", "세탁기", "인덕션·가스레인지", "전자레인지", "침대", "책상", "옷장", "와이파이", "엘리베이터", "주차", "반려동물 가능", "전입신고 가능")

@Composable
fun RoomNewScreen(onBack: () -> Unit, onDone: () -> Unit, needLogin: () -> Unit) {
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    var kind by remember { mutableStateOf("succ") }
    var sgg by remember { mutableStateOf<Sgg?>(null) }; var dong by remember { mutableStateOf<String?>(null) }
    var size by remember { mutableStateOf("one") }; var htype by remember { mutableStateOf("villa") }
    var area by remember { mutableStateOf("") }; var floor by remember { mutableStateOf("") }
    var dep by remember { mutableStateOf("") }; var rent by remember { mutableStateOf("") }; var fee by remember { mutableStateOf("") }
    var moveIn by remember { mutableStateOf("") }; var leaseEnd by remember { mutableStateOf("") }; var shortTo by remember { mutableStateOf("") }
    val opts = remember { mutableStateListOf<String>() }
    var title by remember { mutableStateOf("") }; var body by remember { mutableStateOf("") }; var contact by remember { mutableStateOf("") }
    var landlord by remember { mutableStateOf(false) }
    val photos = remember { mutableStateListOf<Bitmap>() }
    var msg by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }

    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(5)) { uris: List<Uri> ->
        scope.launch {
            val bs = withContext(Dispatchers.IO) { uris.mapNotNull { u -> runCatching { ctx.contentResolver.openInputStream(u)?.use { BitmapFactory.decodeStream(it) } }.getOrNull()?.let { shrink(it) } } }
            bs.forEach { if (photos.size < 5) photos.add(it) }
        }
    }

    FormFrame("방 올리기", onBack, msg, busy, "올리기", {
        val s = sgg
        val ymd = Regex("^20\\d\\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$"); val ym = Regex("^20\\d\\d-(0[1-9]|1[0-2])$")
        msg = when {
            s == null || dong == null -> "동네를 골라 주세요"
            dep.toIntOrNull() == null || rent.toIntOrNull() == null -> "보증금과 월세를 만원 단위로 적어 주세요"
            !ymd.matches(moveIn) -> "입주 가능한 날을 2027-03-01처럼 적어 주세요"
            kind == "succ" && !ym.matches(leaseEnd) -> "남은 계약이 끝나는 달을 2028-02처럼 적어 주세요"
            kind == "short" && (!ymd.matches(shortTo) || shortTo <= moveIn) -> "단기 양도가 끝나는 날을 입주일 뒤로 적어 주세요"
            title.trim().length < 4 -> "제목을 4자 이상 적어 주세요"
            !Regex("^https://open\\.kakao\\.com/o/[A-Za-z0-9]{4,20}$").matches(contact.trim()) -> "연락받을 카카오 오픈채팅 링크(https://open.kakao.com/o/…)를 넣어 주세요"
            !landlord -> "집주인 동의(확인)를 체크해야 올릴 수 있어요"
            else -> ""
        }
        if (msg.isNotEmpty() || s == null) return@FormFrame
        busy = true
        scope.launch {
            val pics = withContext(Dispatchers.Default) { photos.map { "data:image/jpeg;base64," + Base64.encodeToString(jpeg(it), Base64.NO_WRAP) } }
            val b = JSONObject().put("kind", kind).put("sgg", s.code).put("dong", dong).put("htype", htype).put("size", size)
                .put("area", area.toDoubleOrNull()?.let { it * 3.3058 } ?: "").put("floor", floor).put("dep", dep.toInt()).put("rent", rent.toInt()).put("fee", fee.toIntOrNull() ?: 0)
                .put("move_in", moveIn).put("lease_end", leaseEnd).put("short_to", shortTo).put("opts", JSONArray(opts.toList()))
                .put("title", title.trim()).put("body", body.trim()).put("contact", contact.trim()).put("landlord_ok", landlord).put("photos", JSONArray(pics))
            val (code, j) = runCatching { Api.post("/api/rooms", b) }.getOrDefault(0 to JSONObject().put("error", "보내지 못했어요. 인터넷 연결을 확인해 주세요"))
            busy = false
            when {
                code in 200..299 -> { RoomTarget.id = j.optLong("id"); onDone() }
                code == 401 -> needLogin()
                else -> msg = j.optString("error", "올리지 못했어요")
            }
        }
    }) {
        Choice("어떤 글이에요?", listOf("succ" to "계약 승계", "short" to "단기 양도"), setOf(kind)) { kind = it }
        PlacePicker(true, sgg, dong, { sgg = it; dong = null }, { dong = it })
        Choice("구조", listOf("one" to "원룸", "onehalf" to "1.5룸", "two" to "투룸", "three" to "쓰리룸"), setOf(size)) { size = it }
        Choice("집 종류", listOf("villa" to "빌라", "off" to "오피스텔", "house" to "주택", "apt" to "아파트", "etc" to "기타"), setOf(htype)) { htype = it }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) { Field("크기 (평)", area, "6", true) { area = it.filter { c -> c.isDigit() || c == '.' } } }
            Box(Modifier.weight(1f)) { Field("층", floor, "3", false) { floor = it.take(10) } }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) { Field("보증금", dep, "500", true) { dep = it.filter(Char::isDigit) } }
            Box(Modifier.weight(1f)) { Field("월세", rent, "48", true) { rent = it.filter(Char::isDigit) } }
            Box(Modifier.weight(1f)) { Field("관리비", fee, "7", true) { fee = it.filter(Char::isDigit) } }
        }
        Field("입주 가능일", moveIn, "2027-03-01") { moveIn = it.take(10) }
        if (kind == "succ") Field("남은 계약이 끝나는 달", leaseEnd, "2028-02") { leaseEnd = it.take(7) }
        else Field("단기 양도가 끝나는 날", shortTo, "2027-06-30") { shortTo = it.take(10) }
        Choice("옵션", OPTS.map { it to it }, opts.toSet()) { o -> if (o in opts) opts.remove(o) else opts.add(o) }
        Column {
            Text("사진 (5장까지)", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(bottom = 6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    Modifier.size(72.dp).clip(RoundedCornerShape(14.dp)).background(Color.White).border(1.5.dp, Color(0xFFC9B8AB), RoundedCornerShape(14.dp))
                        .clickable { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    contentAlignment = Alignment.Center
                ) { Icon(Icons.Filled.Add, "사진 추가", tint = C.Sub) }
                photos.forEachIndexed { i, b ->
                    Image(b.asImageBitmap(), "사진 ${i + 1} (눌러서 빼기)", Modifier.size(72.dp).clip(RoundedCornerShape(14.dp)).clickable { photos.removeAt(i) }, contentScale = ContentScale.Crop)
                }
            }
        }
        Field("제목", title, "예: 명륜동 신축 원룸 양도", lines = 1) { title = it.take(40) }
        Field("설명", body, "방 상태, 양도 이유, 입주 조건 (800자)", lines = 4) { body = it.take(800) }
        Field("카카오 오픈채팅 링크", contact, "https://open.kakao.com/o/…") { contact = it.trim() }
        Row(Modifier.clickable { landlord = !landlord }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(26.dp).clip(RoundedCornerShape(8.dp)).background(if (landlord) C.Brand else C.Line), contentAlignment = Alignment.Center) {
                if (landlord) Icon(Icons.Filled.Check, null, tint = Color.White, modifier = Modifier.size(18.dp))
            }
            Text(if (kind == "short") "집주인에게 단기 양도 동의를 받았어요" else "집주인에게 새 세입자와 계약할 수 있는지 확인했어요", fontSize = 14.sp, color = C.Ink)
        }
        Text("사진은 위치 정보(EXIF)를 지우고 올라가요. 글은 30일 뒤 자동으로 내려가요.", style = SubStyle)
    }
}

/** 긴 변 1280px로 줄이고 JPEG로 다시 저장 (위치 정보 제거, 400KB 아래로) */
private fun shrink(b: Bitmap): Bitmap {
    val m = maxOf(b.width, b.height)
    if (m <= 1280) return b
    val r = 1280f / m
    return Bitmap.createScaledBitmap(b, (b.width * r).toInt(), (b.height * r).toInt(), true)
}

private fun jpeg(b: Bitmap): ByteArray {
    var q = 82
    while (true) {
        val o = ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, q, o)
        if (o.size() <= 390 * 1024 || q <= 40) return o.toByteArray()
        q -= 10
    }
}

// ---------- 이메일 로그인 (심사용 코드 포함) ----------
@Composable
fun EmailLoginScreen(onBack: () -> Unit, onDone: () -> Unit) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var needCode by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    FormFrame("이메일로 시작하기", onBack, msg, busy, if (needCode) "로그인" else "로그인 링크 받기", {
        if (!Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$").matches(email.trim())) { msg = "이메일 주소를 확인해 주세요"; return@FormFrame }
        busy = true; msg = ""
        scope.launch {
            if (needCode) {
                val (c, j) = runCatching { Api.post("/api/auth/email/code", JSONObject().put("email", email.trim()).put("code", code.trim()).put("next", "/me/")) }.getOrDefault(0 to JSONObject())
                busy = false
                if (c in 200..299) onDone() else msg = j.optString("error", "로그인하지 못했어요")
            } else {
                val (c, j) = runCatching { Api.post("/api/auth/email", JSONObject().put("email", email.trim()).put("next", "/me/")) }.getOrDefault(0 to JSONObject())
                busy = false
                when {
                    c in 200..299 && j.optBoolean("code") -> { needCode = true; msg = "" }
                    c in 200..299 -> msg = "메일로 로그인 링크를 보냈어요. 이 폰에서 메일의 버튼을 누르면 앱 안 웹 화면에서 로그인돼요."
                    else -> msg = j.optString("error", "보내지 못했어요")
                }
            }
        }
    }) {
        Text("비밀번호 없이, 메일로 받은 링크를 누르면 로그인돼요.", style = SubStyle, fontSize = 14.sp)
        Field("이메일", email, "you@example.com") { email = it.trim() }
        if (needCode) Field("로그인 코드", code, "받은 코드") { code = it.trim() }
    }
}
