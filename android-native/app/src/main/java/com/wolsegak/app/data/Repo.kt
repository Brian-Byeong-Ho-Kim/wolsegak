package com.wolsegak.app.data

import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONArray
import org.json.JSONObject

data class Univ(val name: String, val campus: String, val kind: String, val addr: String, val sgg: String) {
    val key get() = "$name|$campus"
    val label get() = if (campus.isNotEmpty() && campus != "본교" && !name.contains("(")) "$name ($campus)" else name
}

data class Sgg(val code: String, val name: String, val n: Int, val dongs: List<String>) {
    val short get() = name.substringAfter(' ', name)
}

data class Station(val name: String, val lat: Double, val lng: Double, val sgg: String, val region: String, val lines: List<String>)

/** 구별 실거래 (웹 data/sgg/CODE.json 과 같음). row = [type, dong, area, deposit, rent, floor, built, yymmdd, contract] */
class SggData(val code: String, val name: String, val dongs: List<String>, val rows: List<DoubleArray>, val updated: String)

object Repo {
    private val lock = Mutex()
    var univs: List<Univ> = emptyList(); private set
    var sggs: List<Sgg> = emptyList(); private set
    var updated: String = ""; private set
    private var univMed: Map<String, Int> = emptyMap()
    private var univGeo: Map<String, Pair<Double, Double>> = emptyMap()
    var stations: List<Station> = emptyList(); private set
    private val sggCache = HashMap<String, SggData>()

    suspend fun ensureIndex() = lock.withLock {
        if (univs.isNotEmpty()) return@withLock
        val j = Api.obj("/data/index.json")
        updated = j.optString("updated")
        val ua = j.getJSONArray("univ")
        univs = (0 until ua.length()).map { ua.getJSONObject(it) }.map {
            Univ(it.optString("name"), it.optString("campus"), it.optString("kind"), it.optString("addr"), it.optString("sgg"))
        }
        val sa = j.getJSONArray("sgg")
        sggs = (0 until sa.length()).map { sa.getJSONObject(it) }.map { o ->
            val d = o.optJSONArray("d") ?: JSONArray()
            Sgg(o.optString("code"), o.optString("name"), o.optInt("n"), (0 until d.length()).map { d.getString(it) })
        }
        univMed = runCatching {
            val m = Api.obj("/data/univ_m.json")
            m.keys().asSequence().associateWith { m.optInt(it) }
        }.getOrDefault(emptyMap())
    }

    fun medianOf(u: Univ): Int? = univMed[u.key]?.takeIf { it > 0 }
    fun geoOf(u: Univ): Pair<Double, Double>? = univGeo[u.key]

    /** 학교 좌표·역 목록 (지도·역 주변 시세용, 처음 쓸 때 한 번 받는다) */
    suspend fun ensureGeo() {
        ensureIndex()
        lock.withLock { if (stations.isNotEmpty()) return }
        val g = runCatching { Api.obj("/data/univ_geo.json") }.getOrNull()
        val geo = HashMap<String, Pair<Double, Double>>()
        g?.keys()?.forEach { k -> g.optJSONArray(k)?.let { a -> if (a.length() >= 2) geo[k] = a.getDouble(0) to a.getDouble(1) } }
        val st = runCatching { Api.obj("/data/stations.json").getJSONArray("list") }.getOrNull()
        val list = if (st == null) emptyList() else (0 until st.length()).map { st.getJSONObject(it) }.map { o ->
            val ln = o.optJSONArray("lines")
            Station(o.optString("n"), o.optDouble("lat"), o.optDouble("lng"), o.optString("sgg"), o.optString("region"), (0 until (ln?.length() ?: 0)).map { ln!!.getString(it) })
        }
        lock.withLock { univGeo = geo; stations = list }
    }

    fun stationsIn(sgg: String) = stations.filter { it.sgg == sgg }

    fun searchUniv(q: String): List<Univ> {
        val t = q.replace(" ", "").replace("대학교", "대").trim()
        if (t.isEmpty()) return emptyList()
        return univs.filter {
            val n = it.name.replace(" ", "")
            n.contains(t) || n.replace("대학교", "대").contains(t)
        }.sortedBy { it.name.length }.take(8)
    }

    /** "관악구 신림동", "신림동", "종로구" 같은 입력 → 구(+동) */
    fun searchArea(q: String): Pair<Sgg, String?>? {
        val toks = q.split(' ', ',').map { it.trim() }.filter { it.isNotEmpty() }
        if (toks.isEmpty()) return null
        var best: Sgg? = null
        for (t in toks) {
            best = sggs.firstOrNull { s -> s.name.split(' ').any { it == t || it.removeSuffix("구").removeSuffix("시").removeSuffix("군") == t } }
            if (best != null) break
        }
        fun dongOf(s: Sgg): String? {
            for (t in toks) {
                val c = listOf(t, t.removeSuffix("동"), t.replace(Regex("제?\\d+동$"), "동"))
                s.dongs.firstOrNull { d -> c.contains(d) || c.contains(d.removeSuffix("동")) }?.let { return it }
            }
            return null
        }
        if (best == null) {
            best = sggs.filter { dongOf(it) != null }.maxByOrNull { it.n } ?: return null
        }
        return best to dongOf(best)
    }

    suspend fun sgg(code: String): SggData {
        lock.withLock { sggCache[code] }?.let { return it }
        val j = Api.obj("/data/sgg/$code.json")
        val d = j.getJSONArray("dongs")
        val r = j.getJSONArray("rows")
        val rows = ArrayList<DoubleArray>(r.length())
        for (i in 0 until r.length()) {
            val a = r.getJSONArray(i)
            rows += DoubleArray(9) { k -> if (k < a.length() && !a.isNull(k)) a.optDouble(k, Double.NaN) else Double.NaN }
        }
        val data = SggData(code, j.optString("name"), (0 until d.length()).map { d.getString(it) }, rows, j.optString("updated"))
        lock.withLock { sggCache[code] = data }
        return data
    }

    // ---------- 이웃 ----------
    suspend fun rooms(kind: String?): List<JSONObject> {
        val q = if (kind != null) "?kind=" + Api.enc(kind) else ""
        val a = Api.obj("/api/rooms$q").optJSONArray("list") ?: JSONArray()
        return (0 until a.length()).map { a.getJSONObject(it) }
    }

    suspend fun room(id: Long): JSONObject = Api.obj("/api/rooms/item?id=$id").let { it.optJSONObject("room") ?: it }

    suspend fun reviews(sgg: String, dong: String?): JSONObject {
        val q = "?sgg=$sgg" + (dong?.let { "&dong=" + Api.enc(it) } ?: "")
        return Api.obj("/api/reviews$q")
    }

    suspend fun me(): JSONObject? = runCatching { Api.obj("/api/me").optJSONObject("user") }.getOrNull()
}
