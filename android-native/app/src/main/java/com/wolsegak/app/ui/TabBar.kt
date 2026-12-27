package com.wolsegak.app.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** 아래 탭: 아이폰 앱처럼 떠 있는 둥근 막대. 고른 탭은 연한 주황 바탕 + 채운 아이콘 */
data class PillTab(val route: String, val label: String, val icon: ImageVector, val iconOn: ImageVector)

@Composable
fun PillTabBar(tabs: List<PillTab>, current: String?, onPick: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    Box(Modifier.fillMaxWidth().navigationBarsPadding().padding(start = 14.dp, end = 14.dp, top = 4.dp, bottom = 8.dp)) {
        Row(
            Modifier.fillMaxWidth().height(64.dp)
                .shadow(14.dp, RoundedCornerShape(32.dp), ambientColor = C.Ink.copy(alpha = .18f), spotColor = C.Ink.copy(alpha = .18f))
                .clip(RoundedCornerShape(32.dp)).background(Color.White.copy(alpha = .97f))
                .border(1.dp, C.Line, RoundedCornerShape(32.dp))
                .padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically
        ) {
            tabs.forEach { t ->
                val on = current == t.route
                val bg by animateColorAsState(if (on) C.Soft else Color.Transparent, label = "bg")
                val fg by animateColorAsState(if (on) C.BrandInk else Color(0xFF3A332E), label = "fg")
                val s by animateFloatAsState(if (on) 1.08f else 1f, spring(dampingRatio = .55f), label = "s")
                Column(
                    Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(26.dp)).background(bg)
                        .semantics { selected = on }
                        .clickable(interactionSource = remember { MutableInteractionSource() }, indication = androidx.compose.material3.ripple(), role = Role.Tab) {
                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove); onPick(t.route)
                        },
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center
                ) {
                    Icon(if (on) t.iconOn else t.icon, null, tint = fg, modifier = Modifier.size(24.dp).scale(s))
                    Text(t.label, fontSize = 11.5.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium, color = fg, modifier = Modifier.padding(top = 2.dp))
                }
            }
        }
    }
}
