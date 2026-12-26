package com.wolsegak.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Judge
import com.wolsegak.app.data.Repo
import org.json.JSONObject

private val KIND = mapOf("succ" to "계약 승계", "short" to "단기 양도")
private val HTYPE = mapOf("villa" to "빌라", "off" to "오피스텔", "house" to "주택", "apt" to "아파트", "etc" to "기타")
private val SIZE = mapOf("one" to "원룸", "onehalf" to "1.5룸", "two" to "투룸", "three" to "쓰리룸")

object RoomTarget { var id: Long = 0 }

private fun JSONObject.s(k: String) = if (isNull(k)) "" else optString(k)

@Composable
fun NeighborsScreen(tab0: Int, onRoom: () -> Unit, openWeb: (String, String) -> Unit) {
    var tab by remember { mutableIntStateOf(tab0) }
    Box(Modifier.fillMaxSize().background(C.Bg)) {
        Column(Modifier.fillMaxSize()) {
            BigTitle("이웃")
            Segmented(listOf("방 넘겨요", "동네 리뷰"), tab) { tab = it }
            if (tab == 0) RoomsList(onRoom) else ReviewsList()
        }
        ExtendedFloatingActionButton(
            onClick = { if (tab == 0) openWeb("방 올리기", Api.BASE + "/rooms/new/") else openWeb("동네 리뷰 쓰기", Api.BASE + "/review/") },
            containerColor = C.BrandBtn, contentColor = Color.White, shape = RoundedCornerShape(26.dp),
            icon = { Icon(Icons.Filled.Add, null) }, text = { Text(if (tab == 0) "방 올리기" else "리뷰 쓰기", fontWeight = FontWeight.Bold) },
            modifier = Modifier.align(Alignment.BottomEnd).padding(20.dp)
        )
    }
}

@Composable
private fun RoomsList(onRoom: () -> Unit) {
    var kind by remember { mutableStateOf<String?>(null) }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    var failed by remember { mutableStateOf(false) }
    LaunchedEffect(kind) { list = null; failed = false; runCatching { Repo.rooms(kind) }.onSuccess { list = it }.onFailure { failed = true } }
    Row(
        Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFFFFF7ED))
            .border(1.dp, Color(0xFFFED7AA), RoundedCornerShape(14.dp)).padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(Icons.Filled.Warning, null, tint = C.BrandInk, modifier = Modifier.size(18.dp))
        Text("직거래 전 등기부등본과 집주인 동의를 꼭 확인하세요", fontSize = 13.sp, color = Color(0xFF9A3412))
    }
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Pill("전체", kind == null, dark = true) { kind = null }
        KIND.forEach { (k, n) -> Pill(n, kind == k, dark = true) { kind = k } }
    }
    val l = list
    when {
        failed -> ErrorBox("목록을 불러오지 못했어요.") { kind = kind }
        l == null -> Loading()
        l.isEmpty() -> ErrorBox("아직 올라온 방이 없어요. 첫 글을 올려 보세요.")
        else -> LazyColumn(contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 96.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(l) { r ->
                CardBox(padding = PaddingValues(14.dp), onClick = { RoomTarget.id = r.optLong("id"); onRoom() }) {
                    Badge(KIND[r.s("kind")] ?: "방 넘겨요", C.BrandInk, C.Soft)
                    Text(r.s("title").ifBlank { "${r.s("dong")} ${SIZE[r.s("size")] ?: "방"}" }, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
                    Text(listOf(r.s("dong"), r.s("univ").ifBlank { r.s("stn") }, SIZE[r.s("size")] ?: "", if (r.optInt("floor") != 0) "${r.optInt("floor")}층" else "").filter { it.isNotBlank() }.joinToString(" · "), style = SubStyle)
                    Text("${Judge.won(r.optInt("dep"))} / ${r.optInt("rent")}" + (if (r.optInt("fee") > 0) " · 관리비 ${r.optInt("fee")}" else ""), fontWeight = FontWeight.Black, fontSize = 16.sp, color = C.Ink, modifier = Modifier.padding(top = 4.dp))
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ReviewsList() {
    var q by remember { mutableStateOf("종로구 명륜") }
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var failed by remember { mutableStateOf("") }
    var place by remember { mutableStateOf("") }
    LaunchedEffect(q) {
        data = null; failed = ""
        runCatching { Repo.ensureIndex() }
        val a = Repo.searchArea(q)
        if (a == null) { failed = "동네를 찾지 못했어요. \"관악구 신림동\"처럼 적어 주세요."; return@LaunchedEffect }
        place = a.first.short + (a.second?.let { " $it" } ?: "")
        runCatching { Repo.reviews(a.first.code, a.second) }.onSuccess { data = it }.onFailure { failed = "리뷰를 불러오지 못했어요." }
    }
    var typed by remember { mutableStateOf("") }
    SearchField(typed, "동네 검색 (예: 관악구 신림동) 후 완료") { typed = it; if (it.endsWith(" ") || it.endsWith("동")) q = it.trim() }
    val d = data
    when {
        failed.isNotEmpty() -> ErrorBox(failed)
        d == null -> Loading()
        else -> {
            val list = d.optJSONArray("list")
            Column(Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 96.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("$place 리뷰 ${d.optInt("n")}개", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                if (list == null || list.length() == 0) {
                    ErrorBox("리뷰가 ${d.optInt("min", 3)}개 이상 모이면 내용을 보여 드려요. 이 동네에 살았다면 리뷰를 남겨 주세요.")
                } else for (i in 0 until list.length()) {
                    val r = list.getJSONObject(i)
                    CardBox {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(r.s("dong").ifBlank { place }, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = C.Ink, modifier = Modifier.weight(1f))
                            val stars = ((r.optDouble("r_value", 0.0) + r.optDouble("r_quiet", 0.0) + r.optDouble("r_care", 0.0)) / 3).let { if (it.isNaN()) 0.0 else it }
                            Text("★".repeat(stars.toInt().coerceIn(0, 5)) + "☆".repeat(5 - stars.toInt().coerceIn(0, 5)), color = Color(0xFFF59E0B), fontSize = 14.sp)
                        }
                        Text(listOf(HTYPE[r.s("htype")] ?: "", "${r.optInt("dep")}/${r.optInt("rent")}", if (r.optInt("year") > 0) "${r.optInt("year")}년 계약" else "").filter { it.isNotBlank() }.joinToString(" · "), style = SubStyle)
                        if (r.s("good").isNotBlank()) Text("좋았던 점  " + r.s("good"), fontSize = 14.sp, lineHeight = 21.sp, color = C.Ink, modifier = Modifier.padding(top = 6.dp))
                        if (r.s("bad").isNotBlank()) Text("아쉬운 점  " + r.s("bad"), fontSize = 14.sp, lineHeight = 21.sp, color = C.Ink, modifier = Modifier.padding(top = 4.dp))
                        val tags = r.optJSONArray("tags")
                        if (tags != null && tags.length() > 0) FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            for (k in 0 until tags.length()) Text(tags.getString(k), fontSize = 12.sp, color = C.Sub, modifier = Modifier.clip(RoundedCornerShape(6.dp)).background(C.Track).padding(horizontal = 8.dp, vertical = 3.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun RoomDetailScreen(onBack: () -> Unit, openWeb: (String, String) -> Unit) {
    var r by remember { mutableStateOf<JSONObject?>(null) }
    var failed by remember { mutableStateOf("") }
    LaunchedEffect(RoomTarget.id) { runCatching { Repo.room(RoomTarget.id) }.onSuccess { r = it }.onFailure { failed = if (it is com.wolsegak.app.data.ApiError && it.code == 410) "운영자가 확인 중인 글이에요." else "글을 불러오지 못했어요." } }
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("방 넘겨요", onBack)
        val x = r
        when {
            failed.isNotEmpty() -> ErrorBox(failed)
            x == null -> Loading()
            else -> {
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (x.optInt("photos") > 0) RemoteImage(Api.BASE + "/api/rooms/photo?id=${x.optLong("id")}&i=0", Modifier.fillMaxWidth().height(220.dp).clip(RoundedCornerShape(18.dp)))
                    Badge(KIND[x.s("kind")] ?: "방 넘겨요", C.BrandInk, C.Soft)
                    Text(x.s("title"), fontSize = 22.sp, fontWeight = FontWeight.Black, color = C.Ink)
                    Text(listOf(x.s("dong"), x.s("univ"), x.s("stn")).filter { it.isNotBlank() }.joinToString(" · "), style = SubStyle)
                    CardBox {
                        Text("보증금 / 월세", style = SubStyle)
                        Text("${Judge.won(x.optInt("dep"))} / ${x.optInt("rent")}" + (if (x.optInt("fee") > 0) " · 관리비 ${x.optInt("fee")}" else ""), fontSize = 22.sp, fontWeight = FontWeight.Black, color = C.Ink)
                    }
                    CardBox {
                        listOf(
                            "구조" to (SIZE[x.s("size")] ?: ""), "집 종류" to (HTYPE[x.s("htype")] ?: ""), "크기" to (if (x.optDouble("area", 0.0) > 0) "${x.optDouble("area")}㎡" else ""),
                            "층" to (if (x.has("floor") && !x.isNull("floor")) "${x.optInt("floor")}층" else ""), "입주 가능" to x.s("move_in"), "계약 끝" to x.s("lease_end"), "단기 양도 끝" to x.s("short_to")
                        ).filter { it.second.isNotBlank() }.forEach { (k, v) ->
                            Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) { Text(k, style = SubStyle, modifier = Modifier.weight(1f)); Text(v, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = C.Ink) }
                        }
                    }
                    if (x.s("body").isNotBlank()) Text(x.s("body"), fontSize = 15.sp, lineHeight = 23.sp, color = C.Ink)
                    Spacer(Modifier.height(8.dp))
                }
                PrimaryButton("글쓴이에게 연락하기", Modifier.navigationBarsPadding().padding(horizontal = 20.dp, vertical = 10.dp)) {
                    openWeb("방 넘겨요", Api.BASE + "/rooms/view/?id=${x.optLong("id")}")
                }
            }
        }
    }
}
