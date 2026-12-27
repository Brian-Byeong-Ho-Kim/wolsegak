package com.wolsegak.app.data

/**
 * 편하게 적은 문장에서 위치·보증금·월세·크기·관리비를 뽑는다 (AI 아님, 규칙 기반).
 * 예: "신림역 근처 500에 45 원룸 비싸?", "건대 보증금 천 월세 60", "그럼 월세 50이면?"
 */
object Ask {
    data class Place(val sgg: String, val dong: String?, val label: String)
    data class Got(
        val place: Place? = null,
        val choices: List<Place> = emptyList(),
        val dep: Double? = null,
        val rent: Double? = null,
        val fee: Double? = null,
        val area: Double? = null,
        val oneRoom: Boolean = false,
        val jeonse: Boolean = false,
        val bare: Double? = null,
        val reset: Boolean = false,
    ) {
        val empty get() = place == null && choices.isEmpty() && dep == null && rent == null && fee == null && area == null && !oneRoom && !jeonse && bare == null && !reset
    }

    private val TAIL = Regex("(근처|주변|부근|쪽|앞|인근|에서|으로|에|은|는|이|가|을|를|로|이야|인데|이면|면|요|야|임|거|도)$")

    private fun money(s: String): Double? {
        val t = s.replace(Regex("[,\\s원]"), "").removeSuffix("만")
        if (t == "천") return 1000.0
        if (t.endsWith("억") || t.contains("억")) return Judge.money(t.replace(Regex("^억"), "1억"))
        return Judge.money(t)
    }

    fun understand(raw: String): Got {
        val src = raw.trim()
        if (Regex("처음부터|다시 시작|새로 시작|다른 방").containsMatchIn(src)) return Got(reset = true)

        val r = Listing.parse(src)
        val t = r.text
        var dep = r.dep; var rent = r.rent; var fee = r.fee; var area = r.area
        if (r.jeonse) return Got(jeonse = true)

        // "500에 45", "천에 50", "1억에 월 30"
        if (rent == null) Regex("((?:\\d+(?:\\.\\d+)?억\\s*)?(?:\\d+(?:\\.\\d+)?천|천)?\\s*\\d*)\\s*만?\\s*원?\\s*에\\s*(?:월세?\\s*)?(\\d+(?:\\.\\d+)?)").find(t)?.let { m ->
            val a = money(m.groupValues[1]); val b = m.groupValues[2].toDoubleOrNull()
            if (a != null && b != null && b in 1.0..999.0) { dep = a; rent = b }
        }
        // "보증금 천", "보증금 1억"
        if (dep == null) Regex("보증금\\s*:?\\s*((?:\\d+(?:\\.\\d+)?)?억\\s*\\d*천?|\\d*천|\\d[\\d,]*)").find(t)?.let { m -> money(m.groupValues[1])?.let { dep = it } }
        // "월 45", "월세 45"
        if (rent == null) Regex("월세?\\s*(\\d+(?:\\.\\d+)?)\\s*만?").find(t)?.let { rent = it.groupValues[1].toDouble() }
        // "관리비 없어", "관리비 7"
        if (fee == null && Regex("관리비\\s*(없|0)").containsMatchIn(t)) fee = 0.0
        val oneRoom = Regex("원룸|오피스텔").containsMatchIn(t)
        if (area == null) when {
            Regex("투룸|2룸|방\\s?2개").containsMatchIn(t) -> area = 33.0
            Regex("쓰리룸|3룸|방\\s?3개").containsMatchIn(t) -> area = 50.0
        }

        // 숫자 하나만 적었으면 (지금 묻고 있는 칸에 넣는다)
        val bare = if (dep == null && rent == null && fee == null && area == null)
            Regex("^\\s*([\\d.,]+\\s*(?:억|천)?\\s*\\d*\\s*천?|천|\\d*억)\\s*만?\\s*원?\\s*(?:이요|요|이면|면|이면요|이면\\?|\\?)?\\s*\\??$").find(src)?.let { money(it.groupValues[1]) }
        else null

        // 위치: 숫자·조건 말을 지우고 남은 낱말로 역 → 학교 → 구·동 순서로 찾는다
        val words = t.replace(Regex("\\d[\\d.,]*\\s*(억|천|만원|만|원|평|㎡|층)?"), " ")
            .replace(Regex("보증금|월세|관리비|전세|원룸|투룸|쓰리룸|오피스텔|비싸[가-힣]*|싸[가-힣]*|적당[가-힣]*|적정[가-힣]*|어때[가-힣]*|괜찮[가-힣]*|얼마[가-힣]*|그럼|이면|정도|짜리|방|집"), " ")
            .split(Regex("[\\s,.?!~·/]+"))
            .map { w -> var x = w.trim(); repeat(3) { x = x.replace(TAIL, "") }; x }
            .filter { it.length >= 2 }

        var place: Place? = null
        var choices: List<Place> = emptyList()
        for (w in words) {
            if (w.endsWith("역") && w.length >= 2) {
                val base = w.removeSuffix("역")
                val st = Repo.stations.filter { it.name.removeSuffix("역") == base }
                if (st.isNotEmpty()) {
                    val s = st.first()
                    val sg = Repo.sggs.firstOrNull { it.code == s.sgg }
                    place = Place(s.sgg, null, s.name.removeSuffix("역") + "역" + (sg?.let { " (${it.short})" } ?: ""))
                    break
                }
            }
        }
        if (place == null) for (w in words) {
            val us = Repo.univs.filter { Repo.univExact(it, w) }
            if (us.size == 1) { place = Place(us[0].sgg, null, us[0].label); break }
            if (us.size > 1) { choices = us.take(5).map { Place(it.sgg, null, it.label) }; break }
        }
        if (place == null && choices.isEmpty() && words.isNotEmpty()) {
            Repo.searchArea(words.joinToString(" "))?.let { (s, d) -> place = Place(s.code, d, s.short + (d?.let { " $it" } ?: "")) }
        }
        // 「OO역」인데 역 목록에 없으면 역 이름을 뺀 낱말(동 이름)로 한 번 더
        if (place == null && choices.isEmpty()) {
            words.firstOrNull { it.endsWith("역") }?.let { w -> Repo.searchArea(w.removeSuffix("역"))?.let { (s, d) -> place = Place(s.code, d, s.short + (d?.let { " $it" } ?: "")) } }
        }

        return Got(place, choices, dep, rent, fee, area, oneRoom, false, bare)
    }
}
