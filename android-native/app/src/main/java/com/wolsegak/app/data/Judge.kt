package com.wolsegak.app.data

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** 웹(index.html run())과 같은 판정 규칙. 월세만 다룬다(전세는 웹으로). */
object Judge {
    const val RATE = 0.06 // 보증금 차이를 월세로 환산하는 연 전환율 (웹 기본값과 같음)

    enum class Level(val label: String, val title: String) {
        GOOD("싼 편", "싼 편이에요"), OK("적정", "적정한 편이에요"), WARN("조금 비쌈", "조금 비싼 편이에요"),
        BAD("비쌈", "비싼 편이에요"), BAIT("미끼매물 주의", "시세보다 너무 싸요"), NONE("판정 보류", "비교할 거래가 부족해요")
    }

    data class Input(
        val sgg: String, val dong: String?, val place: String,
        val deposit: Double, val rent: Double, val fee: Double?, val areaM2: Double?
    )

    data class Recent(val dong: String, val area: Double, val deposit: Int, val rent: Int, val yymmdd: Int, val built: Int?)

    data class Result(
        val input: Input, val level: Level, val n: Int, val pct: Double, val desc: String,
        val p25: Double, val p50: Double, val p75: Double, // 내 보증금으로 맞춘 월세(만원)
        val dongFallback: Boolean, val recent: List<Recent>, val updated: String
    ) {
        val percent get() = (pct * 100).roundToInt()
        val diff get() = input.rent - p50
    }

    fun q(a: List<Double>, p: Double): Double {
        if (a.isEmpty()) return Double.NaN
        val s = a.sorted()
        val i = (s.size - 1) * p
        val lo = floor(i).toInt(); val hi = ceil(i).toInt()
        return s[lo] + (s[hi] - s[lo]) * (i - lo)
    }

    fun run(data: SggData, inp: Input): Result {
        val dep = inp.deposit; val rent = inp.rent
        val ranges: List<Pair<Double, Double>> =
            if (inp.areaM2 != null && inp.areaM2 > 0) listOf(inp.areaM2 * 0.75 to inp.areaM2 * 1.25) else listOf(0.0 to 23.0)
        fun inArea(a: Double) = ranges.any { (lo, hi) -> a > lo && a <= hi }
        // 집 종류 0,1,2(단독다가구·연립다세대·오피스텔), 신규 계약만, 월세 거래만
        val pool = data.rows.filter { r ->
            val t = r[0].toInt()
            (t == 0 || t == 1 || t == 2) && inArea(r[2]) && r[8].toInt() != 2 && r[4] > 0
        }
        val dongIdx = inp.dong?.let { data.dongs.indexOf(it) } ?: -1
        var selAll = if (dongIdx >= 0) pool.filter { it[1].toInt() == dongIdx } else pool
        var fallback = false
        if (dongIdx >= 0 && selAll.size < 15 && pool.size >= 15) { selAll = pool; fallback = true }

        var sel = selAll
        val tries = listOf(
            max(0.0, min(dep * 0.5, dep - 300)) to max(dep * 2, dep + 300),
            if (dep <= 1000) 0.0 to max(2000.0, dep * 2) else dep * 0.5 to dep * 2
        )
        for ((lo, hi) in tries) {
            val b = selAll.filter { it[3] in lo..hi }
            if (b.size >= 30) { sel = b; break }
        }
        val vals = sel.map { it[4] + it[3] * RATE / 12 }
        val myVal = rent + dep * RATE / 12
        val n = vals.size
        val pct = if (n > 0) (vals.count { it < myVal } + vals.count { it == myVal } / 2.0) / n else Double.NaN
        val below = vals.count { it < myVal }
        var bait = n >= 20 && pct < 0.05
        var feeTrick = false
        if (bait && (inp.fee ?: 0.0) > 0) {
            val pct2 = vals.count { it < myVal + inp.fee!! }.toDouble() / n
            if (pct2 >= 0.05) { bait = false; feeTrick = true }
        }
        val atMy = { v: Double -> v - dep * RATE / 12 }
        val p = (pct * 100).roundToInt()
        var level = Level.NONE
        var desc = "집 크기를 바꾸거나 옆 동네로 다시 비교해 보세요."
        if (n >= 8) {
            level = when { pct < .25 -> Level.GOOD; pct < .6 -> Level.OK; pct < .8 -> Level.WARN; else -> Level.BAD }
            desc = "비슷한 집 ${"%,d".format(n)}건 중 " + (if (p <= 50) "싼 쪽 ${max(1, p)}%" else "비싼 쪽 ${max(1, 100 - p)}%") + " 위치예요."
            if (bait) {
                level = Level.BAIT
                desc = "비슷한 집 ${"%,d".format(n)}건 중 이보다 싸게 계약된 건 ${below}건뿐이에요. 실제로 없는 미끼매물일 수 있으니 꼭 확인하세요."
            } else if (feeTrick) {
                level = Level.WARN
                desc = "월세만 보면 아주 싸지만, 관리비 ${inp.fee!!.roundToInt()}만원을 합치면 평범한 가격이에요. 관리비에 무엇이 포함됐는지 확인하세요."
            }
            if (n < 30) desc += " (거래가 적어서 참고만 하세요)"
            if (fallback) desc += " ${inp.dong} 거래가 적어 ${data.name.substringAfter(' ')} 전체와 비교했어요."
        }
        val recent = sel.sortedByDescending { it[7] }.take(25).map {
            Recent(data.dongs.getOrElse(it[1].toInt()) { "" }, it[2], it[3].roundToInt(), it[4].roundToInt(), it[7].toInt(),
                if (it[6] > 0) it[6].toInt() else null) // 준공연도 (값 없으면 NaN → null)
        }
        return Result(
            inp, level, n, pct, desc,
            atMy(q(vals, .25)), atMy(q(vals, .5)), atMy(q(vals, .75)),
            fallback, recent, data.updated
        )
    }

    /** 원룸(전용 23㎡ 이하, 보증금 2천 이하, 신규 월세) 중간 월세 — 학교·동네 시세 화면 */
    data class Stats(val n: Int, val p25: Double, val p50: Double, val p75: Double, val byType: List<Pair<String, Double>>)

    fun stats(data: SggData, dong: String?): Stats {
        val di = dong?.let { data.dongs.indexOf(it) } ?: -1
        val base = data.rows.filter { r -> r[4] > 0 && r[3] <= 2000 && r[8].toInt() != 2 && (di < 0 || r[1].toInt() == di) }
        val one = base.filter { it[2] <= 23 && it[0].toInt() in 0..2 }.map { it[4] }
        val names = listOf("단독·다가구", "연립·다세대", "오피스텔")
        val byType = names.mapIndexedNotNull { t, nm ->
            val v = base.filter { it[0].toInt() == t && it[2] <= 23 }.map { it[4] }
            if (v.size >= 5) nm to q(v, .5) else null
        }
        return Stats(one.size, q(one, .25), q(one, .5), q(one, .75), byType)
    }

    /** "1억5천", "1천", "500" → 만원 */
    fun money(s: String): Double? {
        val t = s.replace(Regex("[,\\s원]"), "")
        val m = Regex("^(?:(\\d+(?:\\.\\d+)?)억)?(?:(\\d+(?:\\.\\d+)?)천)?(\\d+(?:\\.\\d+)?)?만?$").find(t) ?: return null
        val (a, b, c) = m.destructured
        if (a.isEmpty() && b.isEmpty() && c.isEmpty()) return null
        return (a.toDoubleOrNull() ?: 0.0) * 10000 + (b.toDoubleOrNull() ?: 0.0) * 1000 + (c.toDoubleOrNull() ?: 0.0)
    }

    /** 건물 연식: "12년(2014)", 올해 준공이면 "신축(2026)" */
    fun age(built: Int): String {
        val y = java.util.Calendar.getInstance().get(java.util.Calendar.YEAR) - built
        return (if (y <= 0) "신축" else "${y}년") + "($built)"
    }

    fun won(man: Int): String = when {
        man >= 10000 -> (man / 10000).toString() + "억" + (if (man % 10000 > 0) " " + "%,d".format(man % 10000) else "")
        else -> "%,d".format(man)
    }
}
