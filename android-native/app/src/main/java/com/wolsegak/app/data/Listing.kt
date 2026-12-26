package com.wolsegak.app.data

import org.json.JSONObject

/** 매물 링크·공유 문구에서 보증금·월세·면적·관리비·위치를 읽는다 (웹 parseListing과 같은 규칙) */
object Listing {
    data class Parsed(
        val jeonse: Boolean = false, val dep: Double? = null, val rent: Double? = null,
        val fee: Double? = null, val area: Double? = null, val text: String = ""
    )

    private const val AMT = "(\\d+(?:\\.\\d+)?억\\s?(?:\\d[\\d,]*(?:천)?)?|\\d+(?:\\.\\d+)?천|\\d[\\d,]*)\\s*만?\\s*원?"
    private fun m(s: String) = Judge.money(s.replace(" ", ""))

    fun parse(raw: String): Parsed {
        val t = raw.replace(Regex("https?://\\S+"), " ").replace(Regex("\\s+"), " ")
        var jeonse = false; var dep: Double? = null; var rent: Double? = null; var fee: Double? = null; var area: Double? = null
        Regex("전세\\s*:?\\s*$AMT").find(t)?.let { jeonse = true; dep = m(it.groupValues[1]) }
        Regex("보증금\\s*:?\\s*$AMT").find(t)?.let { dep = m(it.groupValues[1]) }
        val wr = Regex("월세\\s*:?\\s*$AMT\\s*/\\s*$AMT").find(t)
        if (wr != null) { dep = m(wr.groupValues[1]); rent = m(wr.groupValues[2]) }
        else Regex("월세\\s*:?\\s*$AMT").find(t)?.let { rent = m(it.groupValues[1]) }
        if (rent == null && !jeonse) {
            Regex("(?:^|[^\\d.])$AMT\\s*/\\s*$AMT").find(t)?.let { x ->
                val a = m(x.groupValues[1]); val b = m(x.groupValues[2])
                val after = t.substring(x.range.last + 1)
                if (a != null && b != null && b > 0 && b < 1000 && !Regex("^\\s?(㎡|m²|m2|평|층)").containsMatchIn(after)) { dep = a; rent = b }
            }
        }
        Regex("관리비\\s*:?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(만)?\\s*원?").find(t)?.let {
            val v = it.groupValues[1].replace(",", "").toDouble()
            fee = if (it.groupValues[2].isNotEmpty()) v else if (v >= 1000) Math.round(v / 1000) / 10.0 else v
        }
        if (Regex("관리비\\s*(없음|0원|포함 ?없)").containsMatchIn(t)) fee = 0.0
        val a1 = Regex("전용(?:면적)?\\s*:?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:㎡|m²|m2|평)?").find(t) ?: Regex("(\\d+(?:\\.\\d+)?)\\s*(?:㎡|m²|m2)").find(t)
        if (a1 != null) area = a1.groupValues[1].toDouble()
        else Regex("(\\d+(?:\\.\\d+)?)\\s*평").find(t)?.let { area = Math.round(it.groupValues[1].toDouble() * 33.058) / 10.0 }
        return Parsed(jeonse, dep, rent, fee, area, t)
    }

    fun link(raw: String): String? = Regex("https?://\\S+").find(raw)?.value

    fun isNaver(url: String) = Regex("(^|//)(naver\\.me|[a-z.]*land\\.naver\\.com)").containsMatchIn(url)

    /** 서버의 링크 미리보기(제목·설명)만 읽어 온다. 실패하면 이유 문구를 돌려준다 */
    suspend fun preview(url: String): Result<String> = runCatching {
        val o: JSONObject = try { Api.obj("/api/preview?url=" + Api.enc(url)) } catch (e: ApiError) {
            val msg = Regex("\"error\"\\s*:\\s*\"([^\"]+)\"").find(e.message ?: "")?.groupValues?.get(1)
            error(msg ?: "링크를 읽지 못했어요")
        }
        if (o.has("error")) error(o.getString("error"))
        listOf(o.optString("title"), o.optString("description")).filter { it.isNotBlank() }.joinToString(" ")
    }
}
