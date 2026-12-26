package com.wolsegak.app.ui

import android.content.Intent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Judge
import kotlin.math.abs
import kotlin.math.roundToInt

fun shareUrl(r: Judge.Result): String {
    val i = r.input
    return Api.BASE + "/?s=" + i.sgg + (i.dong?.let { "&d=" + Api.enc(it) } ?: "") + "&dep=" + i.deposit.roundToInt() + "&rent=" + i.rent.roundToInt() +
        (i.fee?.let { "&fee=" + it.roundToInt() } ?: "") + (i.areaM2?.let { "&a=" + it.roundToInt() } ?: "")
}

@Composable
fun ResultScreen(onBack: () -> Unit, onAgain: () -> Unit, onMap: () -> Unit) {
    val r = Session.result
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().background(C.Bg)) {
        BackBar("판정 결과", onBack) {
            if (r != null) IconButton(onClick = {
                val text = "월세각 판정: ${r.input.place} 보증금 ${Judge.won(r.input.deposit.roundToInt())} / 월세 ${r.input.rent.roundToInt()} → ${r.level.label}\n${shareUrl(r)}"
                ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "공유"))
            }) { Icon(Icons.Filled.Share, "공유", tint = C.Ink) }
        }
        if (r == null) { ErrorBox("아직 비교한 방이 없어요."); return@Column }
        val (fg, bg) = levelColors(r.level)
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            CardBox(padding = androidx.compose.foundation.layout.PaddingValues(20.dp)) {
                Text("${r.input.place} · ${if (r.input.areaM2 != null) "투룸" else "원룸"} · 보증금 ${Judge.won(r.input.deposit.roundToInt())}", style = SubStyle)
                Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Badge(r.level.label, fg, bg, big = true)
                    if (r.n > 0) Text("비슷한 방 ${"%,d".format(r.n)}건과 비교", style = SubStyle)
                }
                Text(r.level.title, fontSize = 22.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(top = 12.dp))
                Row(verticalAlignment = Alignment.Bottom) {
                    Text("내 월세 ", style = SubStyle, fontSize = 15.sp, modifier = Modifier.padding(bottom = 8.dp))
                    Text("${r.input.rent.roundToInt()}", fontSize = 44.sp, fontWeight = FontWeight.Black, color = C.Ink)
                    Text("만원", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.padding(bottom = 8.dp, start = 4.dp))
                    Spacer(Modifier.weight(1f))
                    if (r.n >= 8 && !r.p50.isNaN()) {
                        val d = r.diff.roundToInt()
                        Text(
                            if (d == 0) "적정 중간과 같아요" else "중간보다 ${abs(d)}만원 ${if (d < 0) "낮아요" else "높아요"}",
                            fontSize = 14.sp, fontWeight = FontWeight.Bold, color = if (d <= 0) C.Good else C.Warn, modifier = Modifier.padding(bottom = 10.dp)
                        )
                    }
                }
                if (r.n >= 8) {
                    Meter(r.pct)
                    Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("싼 편", style = SubStyle, fontSize = 12.sp); Text("적정", style = SubStyle, fontSize = 12.sp); Text("비싼 편", style = SubStyle, fontSize = 12.sp)
                    }
                }
                Text(r.desc, fontSize = 14.sp, lineHeight = 21.sp, color = C.Ink, modifier = Modifier.padding(top = 12.dp))
            }
            if (r.n >= 8) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Tile(Modifier.weight(1f), "내 보증금이면 적정 월세", "${r.p25.roundToInt()}~${r.p75.roundToInt()}만원", "중간 ${r.p50.roundToInt()}만원")
                val fee = r.input.fee
                Tile(
                    Modifier.weight(1f), "월 실제 부담",
                    if (fee != null) "${(r.input.rent + fee).roundToInt()}만원" else "${r.input.rent.roundToInt()}만원+",
                    if (fee != null) "월세 ${r.input.rent.roundToInt()} + 관리비 ${fee.roundToInt()}" else "관리비는 따로"
                )
            }
            if (r.n >= 8) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                // 월세를 같은 전환율(연 6%)로 보증금에 얹은 값
                val jeonse = (r.input.deposit + r.input.rent * 12 / Judge.RATE).roundToInt()
                Tile(Modifier.weight(1f), "전세로 환산하면", Judge.won(jeonse) + "만", "전환율 연 6% 기준")
                Tile(Modifier.weight(1f), "적정 중간과 차이", "${if (r.diff > 0) "+" else ""}${r.diff.roundToInt()}만원", "내 보증금 기준 중간 ${r.p50.roundToInt()}만")
            }
            if (r.recent.isNotEmpty()) CardBox {
                Text("비슷한 최근 실거래", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                Spacer(Modifier.height(6.dp))
                r.recent.forEachIndexed { i, x ->
                    if (i > 0) HorizontalDivider(color = C.Track)
                    Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        val ym = x.yymmdd.toString().padStart(6, '0')
                        Text("${x.dong} · ${(x.area / 3.3058).roundToInt()}평 · 20${ym.take(2)}.${ym.substring(2, 4)}", fontSize = 14.sp, color = C.Ink)
                        Text("${Judge.won(x.deposit)} / ${x.rent}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = C.Ink)
                    }
                }
            }
            Text("국토교통부 전월세 실거래가 · ${r.updated} 업데이트 · 보증금 차이는 연 6%로 환산", style = SubStyle, fontSize = 12.sp)
            Spacer(Modifier.height(4.dp))
        }
        Row(Modifier.navigationBarsPadding().padding(horizontal = 20.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            SecondaryButton("다른 방 비교", Modifier.weight(1f), onClick = onAgain)
            PrimaryButton("동선 · CCTV 보기", Modifier.weight(1.4f), onClick = onMap)
        }
    }
}

@Composable
private fun Tile(m: Modifier, label: String, value: String, sub: String) {
    CardBox(m, padding = androidx.compose.foundation.layout.PaddingValues(14.dp)) {
        Text(label, style = SubStyle, fontSize = 12.sp)
        Text(value, fontSize = 19.sp, fontWeight = FontWeight.Black, color = C.Ink, modifier = Modifier.padding(top = 4.dp))
        Text(sub, style = SubStyle, fontSize = 12.sp)
    }
}

@Composable
private fun Meter(pct: Double) {
    Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(28.dp)) {
        Canvas(Modifier.fillMaxSize()) {
            val h = 12.dp.toPx(); val y = (size.height - h) / 2
            val w = size.width
            val seg = listOf(0f to .25f to Color(0xFFBBF7D0), .25f to .6f to Color(0xFFD9F99D), .6f to .8f to Color(0xFFFDE68A), .8f to 1f to Color(0xFFFECACA))
            seg.forEach { (range, col) -> drawRect(col, Offset(w * range.first, y), Size(w * (range.second - range.first), h)) }
            val x = (w * pct.toFloat()).coerceIn(4f, w - 4f)
            drawRoundRect(Color.White, Offset(x - 6.dp.toPx(), y - 8.dp.toPx()), Size(12.dp.toPx(), h + 16.dp.toPx()), CornerRadius(6.dp.toPx()))
            drawRoundRect(C.Ink, Offset(x - 3.dp.toPx(), y - 6.dp.toPx()), Size(6.dp.toPx(), h + 12.dp.toPx()), CornerRadius(3.dp.toPx()))
        }
    }
}
