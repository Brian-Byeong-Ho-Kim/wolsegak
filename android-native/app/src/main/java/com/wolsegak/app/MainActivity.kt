package com.wolsegak.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.ui.unit.dp
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.wolsegak.app.data.Api
import com.wolsegak.app.data.Judge
import com.wolsegak.app.data.Repo
import com.wolsegak.app.data.Store
import com.wolsegak.app.ui.C
import com.wolsegak.app.ui.ChecklistScreen
import com.wolsegak.app.ui.CompareScreen
import com.wolsegak.app.ui.GuideScreen
import com.wolsegak.app.ui.LoginScreen
import com.wolsegak.app.ui.MyScreen
import com.wolsegak.app.ui.NeighborsScreen
import com.wolsegak.app.ui.OnboardingScreen
import com.wolsegak.app.ui.PriceDetailScreen
import com.wolsegak.app.ui.PricesScreen
import com.wolsegak.app.ui.ResultScreen
import com.wolsegak.app.ui.RoomDetailScreen
import com.wolsegak.app.ui.Session
import com.wolsegak.app.ui.WebScreen
import com.wolsegak.app.ui.WolsegakTheme
import com.wolsegak.app.ui.YouthScreen
import kotlinx.coroutines.launch

/** 앱 안 웹 화면으로 열 주소 (화면 사이에 넘김) */
object WebTarget { var title = ""; var url = ""; var compare = false }

private val TABS = listOf(
    com.wolsegak.app.ui.PillTab("map", "지도", Icons.Outlined.Map, Icons.Filled.Map),
    com.wolsegak.app.ui.PillTab("compare", "비교", Icons.AutoMirrored.Outlined.Chat, Icons.AutoMirrored.Filled.Chat),
    com.wolsegak.app.ui.PillTab("prices", "시세", Icons.Outlined.BarChart, Icons.Filled.BarChart),
    com.wolsegak.app.ui.PillTab("neighbors", "이웃", Icons.Outlined.Groups, Icons.Filled.Groups),
    com.wolsegak.app.ui.PillTab("my", "MY", Icons.Outlined.Person, Icons.Filled.Person),
)

class MainActivity : ComponentActivity() {
    private var pendingAuth by mutableStateOf<Uri?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val store = Store(this)
        pendingAuth = intent?.data
        setContent { WolsegakTheme { App(store, pendingAuth) { pendingAuth = null } } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        pendingAuth = intent.data
    }
}

@Composable
private fun App(store: Store, authUri: Uri?, consumed: () -> Unit) {
    val nav = rememberNavController()
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val back by nav.currentBackStackEntryAsState()
    val route = back?.destination?.route
    val openWeb: (String, String) -> Unit = { t, u -> WebTarget.title = t; WebTarget.url = u; WebTarget.compare = false; nav.navigate("web") }
    val startCompare: () -> Unit = {
        val t = com.wolsegak.app.ui.PriceTarget
        com.wolsegak.app.ui.CompareStart.set(t.sgg, t.dong, t.univ?.label ?: t.title)
    }
    val go: (String) -> Unit = { r -> if (TABS.any { it.route == r }) nav.switchTab(r) else nav.navigate(r) }
    // 시세 상세 → 지도: 그 학교·역·동으로 옮기고 「내 예산으로 알아보기」를 펼친다
    val priceToMap: () -> Unit = {
        val t = com.wolsegak.app.ui.PriceTarget
        val mt = com.wolsegak.app.ui.MapTarget
        val g = Repo.sggs.firstOrNull { it.code == t.sgg }?.name ?: ""
        if (t.univ != null) { mt.addr = null; mt.kw = t.univ!!.name }
        else if (t.dong != null) { mt.addr = "$g ${t.dong}"; mt.kw = t.dong }
        else { mt.addr = null; mt.kw = t.title.removeSuffix(" 시세") }
        mt.budget = true; mt.go()
    }

    LaunchedEffect(Unit) { if (!store.onboarded) nav.navigate("onboarding") }
    // 「이 근처 방 비교하기」·웹 「판정하기」: 비교 탭으로 (위치·조건은 CompareStart에 담겨 있다)
    LaunchedEffect(com.wolsegak.app.ui.CompareStart.token) {
        if (com.wolsegak.app.ui.CompareStart.token > 0 && route != "compare") {
            if (route == "web") nav.popBackStack()
            nav.switchTab("compare")
        }
    }
    androidx.activity.compose.BackHandler(enabled = route == "onboarding") { store.onboarded = true; nav.popBackStack() }

    // Google 로그인 후 브라우저에서 wolsegak://auth?t=... 로 돌아오면, 앱 안 웹 화면에서 세션으로 바꾼다
    LaunchedEffect(authUri) {
        val u = authUri ?: return@LaunchedEffect
        if (u.scheme == "https" && (u.path ?: "").startsWith("/api/auth/email/verify")) openWeb("로그인", u.toString())
        else if (u.scheme == "wolsegak" && u.host == "auth") {
            val t = u.getQueryParameter("t")
            val err = u.getQueryParameter("error")
            if (t != null) openWeb("마이페이지", Api.BASE + "/api/auth/app?t=" + Uri.encode(t))
            else if (err != null) Toast.makeText(ctx, err, Toast.LENGTH_LONG).show()
        }
        consumed()
    }

    // 🏠: 어디서든 첫 화면(지도 탭)으로
    val goHome: () -> Unit = { com.wolsegak.app.ui.MapTarget.goHome(); nav.switchTab("map") }
    androidx.compose.runtime.CompositionLocalProvider(com.wolsegak.app.ui.LocalGoHome provides goHome) {
    Scaffold(
        containerColor = C.Bg,
        bottomBar = {
            if (TABS.any { it.route == route }) com.wolsegak.app.ui.PillTabBar(TABS, route) { r ->
                if (r == "map") com.wolsegak.app.ui.MapTarget.goHome()
                nav.switchTab(r)
            }
        }
    ) { pad ->
        Box(Modifier.fillMaxSize().padding(bottom = pad.calculateBottomPadding())) {
            NavHost(
                nav, startDestination = "map",
                // 화면 전환: 탭은 살짝 겹치며 바뀌고, 안쪽 화면은 오른쪽에서 밀려 들어온다
                enterTransition = { if (TABS.any { it.route == targetState.destination.route }) androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(180)) else androidx.compose.animation.slideInHorizontally(androidx.compose.animation.core.tween(260)) { it / 3 } + androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(220)) },
                exitTransition = { androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(140)) },
                popEnterTransition = { androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(180)) },
                popExitTransition = { if (TABS.any { it.route == initialState.destination.route }) androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(140)) else androidx.compose.animation.slideOutHorizontally(androidx.compose.animation.core.tween(240)) { it / 3 } + androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(200)) }
            ) {
                composable("onboarding") {
                    OnboardingScreen(
                        onStart = { store.onboarded = true; nav.popBackStack() },
                        onLogin = { store.onboarded = true; nav.popBackStack(); nav.navigate("login") }
                    )
                }
                composable("compare") { CompareScreen(store) { nav.navigate("result") } }
                composable("result") {
                    ResultScreen(onBack = { nav.popBackStack() }, onAgain = { nav.popBackStack() }, onMap = {
                        val r = Session.result
                        val mt = com.wolsegak.app.ui.MapTarget
                        mt.sgg = r?.input?.sgg
                        mt.univKey = r?.let { x -> Repo.univs.firstOrNull { it.label == x.input.place }?.key }
                        if (r != null && mt.univKey == null) {
                            val g = Repo.sggs.firstOrNull { it.code == r.input.sgg }?.name ?: ""
                            mt.addr = if (r.input.dong != null) "$g ${r.input.dong}" else null
                            mt.kw = (g.substringAfter(' ', g) + " " + r.input.place).trim()
                        }
                        mt.go(); nav.switchTab("map")
                    }, onDeal = { x ->
                        Session.result?.let { r ->
                            val mt = com.wolsegak.app.ui.MapTarget
                            mt.deal = listOf(org.json.JSONObject.quote(r.input.sgg), org.json.JSONObject.quote(x.dong), x.area.toString(), x.deposit.toString(), x.rent.toString(), x.yymmdd.toString()).joinToString(",")
                            mt.go(); nav.switchTab("map")
                        }
                    })
                }
                composable("prices") {
                    // 학교·역·동을 고르면 웹과 같은 상세 시세 페이지를 바로 띄우고, 웹 페이지가 없는 곳만 앱 화면으로 보여 준다
                    PricesScreen(onMap = { addr, kw ->
                        val mt = com.wolsegak.app.ui.MapTarget
                        mt.addr = addr; mt.kw = kw; mt.go(); nav.switchTab("map")
                    }) {
                        val w = com.wolsegak.app.ui.PriceTarget.web
                        if (w == null) nav.navigate("priceDetail")
                        else kotlinx.coroutines.MainScope().launch {
                            if (runCatching { Api.text(w) }.isSuccess) { openWeb(com.wolsegak.app.ui.PriceTarget.title + " 시세", Api.BASE + w); WebTarget.compare = true } else nav.navigate("priceDetail")
                        }
                    }
                }
                composable("priceDetail") { PriceDetailScreen(onBack = { nav.popBackStack() }, onCompare = { startCompare(); nav.switchTab("compare") }, onMap = { priceToMap(); nav.switchTab("map") }) }
                composable("map") { com.wolsegak.app.ui.MapScreen() }
                composable("neighbors") { NeighborsScreen(0, onRoom = { nav.navigate("room") }, onWrite = { t -> nav.navigate(if (t == 0) "roomNew" else "reviewNew") }) }
                composable("roomNew") { com.wolsegak.app.ui.RoomNewScreen(onBack = { nav.popBackStack() }, onDone = { nav.popBackStack(); nav.navigate("room") }, needLogin = { nav.navigate("login") }) }
                composable("reviewNew") { com.wolsegak.app.ui.ReviewNewScreen(onBack = { nav.popBackStack() }, onDone = { Toast.makeText(ctx, "리뷰가 올라갔어요. 고마워요!", Toast.LENGTH_SHORT).show(); nav.popBackStack() }, needLogin = { nav.navigate("login") }) }
                composable("emailLogin") { com.wolsegak.app.ui.EmailLoginScreen(onBack = { nav.popBackStack() }, onDone = { Toast.makeText(ctx, "로그인했어요", Toast.LENGTH_SHORT).show(); nav.switchTab("my") }) }
                composable("room") { RoomDetailScreen(onBack = { nav.popBackStack() }, openWeb = openWeb) }
                composable("my") {
                    MyScreen(store, openWeb, go) { s ->
                        // 최근 비교를 다시 계산해서 결과로
                        val scope = kotlinx.coroutines.MainScope()
                        scope.launch {
                            runCatching {
                                Repo.ensureIndex()
                                val u = Repo.univs.firstOrNull { it.label == s.place }
                                val a = if (u == null) Repo.searchArea(s.place) else null
                                val code = u?.sgg ?: a?.first?.code ?: return@launch
                                Judge.run(Repo.sgg(code), Judge.Input(code, a?.second, s.place, s.dep.toDouble(), s.rent.toDouble(), null, null))
                            }.onSuccess { r -> if (r != null) { Session.result = r; nav.navigate("result") } }
                        }
                    }
                }
                composable("login") { LoginScreen(onBack = { nav.popBackStack() }, openWeb = openWeb, onEmail = { nav.navigate("emailLogin") }) }
                composable("checklist") { ChecklistScreen(store, onBack = { nav.popBackStack() }, openWeb = openWeb) }
                composable("guide") { GuideScreen(onBack = { nav.popBackStack() }, openWeb = openWeb) }
                composable("youth") { YouthScreen(onBack = { nav.popBackStack() }, openWeb = openWeb, go = go) }
                composable("web") {
                    WebScreen(WebTarget.title, WebTarget.url, onBack = { nav.popBackStack() }, bottom = if (!WebTarget.compare) null else ({
                        // 시세 상세 아래: 시세를 보고 나서 → 지도에서 내 예산으로 매물 찾기, 또는 이 근처 방 비교
                        androidx.compose.foundation.layout.Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp).navigationBarsPadding(), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(10.dp)) {
                            com.wolsegak.app.ui.SecondaryButton("이 근처 방 비교", Modifier.weight(1f)) { startCompare(); nav.popBackStack(); nav.switchTab("compare") }
                            com.wolsegak.app.ui.PrimaryButton("🗺 지도에서 매물 찾기", Modifier.weight(1.4f)) { priceToMap(); nav.popBackStack(); nav.switchTab("map") }
                        }
                    }))
                }
            }
        }
    }
    }
}

private fun NavHostController.switchTab(route: String) {
    navigate(route) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}
