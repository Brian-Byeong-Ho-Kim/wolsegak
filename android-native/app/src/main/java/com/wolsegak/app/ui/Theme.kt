package com.wolsegak.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Home
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wolsegak.app.data.Judge

object C {
    val Bg = Color(0xFFFFF8F3)
    val Card = Color.White
    val Ink = Color(0xFF1F1A17)
    val Sub = Color(0xFF5A514B)   // 안내 글씨: 연한 배경에서도 읽히게 조금 진하게
    val Line = Color(0xFFEFE3DA)
    val Soft = Color(0xFFFFF1E8)
    val Track = Color(0xFFF4EBE4)
    val Brand = Color(0xFFFF6B3D)      // 장식·막대
    val BrandBtn = Color(0xFFCF440E)   // 흰 글씨가 올라가는 버튼 (대비 4.5:1)
    val BrandInk = Color(0xFFC2410C)   // 글씨
    val Good = Color(0xFF15803D); val GoodBg = Color(0xFFDCFCE7)
    val Warn = Color(0xFFB45309); val WarnBg = Color(0xFFFEF3C7)
    val Bad = Color(0xFFB91C1C); val BadBg = Color(0xFFFEE2E2)
    val Blue = Color(0xFF2563EB)
}

@Composable
fun WolsegakTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(primary = C.BrandBtn, onPrimary = Color.White, background = C.Bg, surface = C.Card, onSurface = C.Ink),
        content = content
    )
}

fun levelColors(l: Judge.Level): Pair<Color, Color> = when (l) {
    Judge.Level.GOOD, Judge.Level.OK -> C.Good to C.GoodBg
    Judge.Level.WARN -> C.Warn to C.WarnBg
    Judge.Level.BAD, Judge.Level.BAIT -> C.Bad to C.BadBg
    Judge.Level.NONE -> C.Sub to C.Track
}

@Composable
fun Badge(text: String, fg: Color, bg: Color, big: Boolean = false) {
    Text(
        text, color = fg, fontWeight = FontWeight.Black, fontSize = if (big) 15.sp else 12.sp,
        modifier = Modifier.clip(RoundedCornerShape(99.dp)).background(bg).padding(horizontal = if (big) 12.dp else 9.dp, vertical = if (big) 5.dp else 3.dp)
    )
}

@Composable
fun BigTitle(title: String, sub: String? = null) {
    Row(Modifier.statusBarsPadding().fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 20.dp, bottom = 10.dp), verticalAlignment = Alignment.Top) {
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 26.sp, fontWeight = FontWeight.Black, color = C.Ink)
            if (sub != null) Text(sub, fontSize = 14.sp, color = C.Sub, modifier = Modifier.padding(top = 4.dp))
        }
        HomeButton()
    }
}

/** 어느 화면에서든 첫 화면(지도)으로 가는 🏠 버튼. MainActivity가 LocalGoHome을 넣어 준다 */
val LocalGoHome = androidx.compose.runtime.staticCompositionLocalOf<(() -> Unit)?> { null }

@Composable
fun HomeButton() {
    val home = LocalGoHome.current ?: return
    IconButton(onClick = home) { Icon(Icons.Filled.Home, "첫 화면으로", tint = C.Ink) }
}

@Composable
fun BackBar(title: String, onBack: () -> Unit, right: @Composable () -> Unit = {}) {
    Row(Modifier.statusBarsPadding().fillMaxWidth().padding(horizontal = 4.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "뒤로", tint = C.Ink) }
        Text(title, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = C.Ink, modifier = Modifier.weight(1f))
        HomeButton()
        right()
    }
}

@Composable
fun CardBox(modifier: Modifier = Modifier, padding: PaddingValues = PaddingValues(16.dp), onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val m = modifier.fillMaxWidth().shadow(1.dp, RoundedCornerShape(18.dp), ambientColor = C.Ink.copy(alpha = .1f), spotColor = C.Ink.copy(alpha = .1f))
        .clip(RoundedCornerShape(18.dp)).background(C.Card)
    Column((if (onClick != null) m.clickable(onClick = onClick) else m).padding(padding), content = content)
}

@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    Button(
        onClick = onClick, enabled = enabled, modifier = modifier.fillMaxWidth().height(54.dp), shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = C.BrandBtn, contentColor = Color.White)
    ) { Text(text, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
}

@Composable
fun SecondaryButton(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick, modifier = modifier.height(54.dp), shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.5.dp, C.Line), colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White, contentColor = C.Ink)
    ) { Text(text, fontWeight = FontWeight.Bold, fontSize = 15.sp) }
}

@Composable
fun Pill(text: String, on: Boolean, modifier: Modifier = Modifier, dark: Boolean = false, onClick: () -> Unit) {
    val bg = if (on) (if (dark) C.Ink else C.Soft) else Color.White
    val fg = if (on) (if (dark) Color.White else C.BrandInk) else C.Ink
    val bd = if (on) (if (dark) C.Ink else C.Brand) else C.Line
    Box(
        modifier.heightIn(min = 40.dp).clip(RoundedCornerShape(if (dark) 99.dp else 12.dp)).background(bg)
            .border(1.5.dp, bd, RoundedCornerShape(if (dark) 99.dp else 12.dp)).clickable(onClick = onClick).padding(horizontal = 14.dp, vertical = 9.dp),
        contentAlignment = Alignment.Center
    ) { Text(text, color = fg, fontWeight = FontWeight.Bold, fontSize = 14.sp) }
}

@Composable
fun Segmented(items: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    Row(
        Modifier.padding(horizontal = 20.dp).fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(C.Track).padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        items.forEachIndexed { i, t ->
            val on = i == selected
            Box(
                Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(12.dp)).background(if (on) Color.White else Color.Transparent).clickable { onSelect(i) },
                contentAlignment = Alignment.Center
            ) { Text(t, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = if (on) C.Ink else C.Sub) }
        }
    }
}

@Composable
fun Loading(text: String = "불러오는 중…") {
    Column(Modifier.fillMaxWidth().padding(40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        CircularProgressIndicator(color = C.Brand, modifier = Modifier.size(32.dp))
        Spacer(Modifier.height(12.dp))
        Text(text, color = C.Sub, fontSize = 14.sp)
    }
}

@Composable
fun ErrorBox(text: String, onRetry: (() -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(text, color = C.Sub, fontSize = 14.sp)
        if (onRetry != null) { Spacer(Modifier.height(10.dp)); SecondaryButton("다시 시도", onClick = onRetry) }
    }
}

val SubStyle = TextStyle(fontSize = 13.sp, color = C.Sub)
