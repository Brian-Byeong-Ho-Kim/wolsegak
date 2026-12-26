package com.wolsegak.app.data

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** 이 폰에만 저장: 처음 실행 여부, 체크리스트, 최근 비교 */
class Store(ctx: Context) {
    private val p: SharedPreferences = ctx.getSharedPreferences("wolsegak", Context.MODE_PRIVATE)

    var onboarded: Boolean
        get() = p.getBoolean("onboarded", false)
        set(v) { p.edit().putBoolean("onboarded", v).apply() }

    fun checked(): Set<String> = p.getStringSet("checks", emptySet())!!.toSet()
    fun setChecked(s: Set<String>) { p.edit().putStringSet("checks", s).apply() }

    data class Saved(val label: String, val level: String, val place: String, val dep: Int, val rent: Int, val at: Long)

    fun recent(): List<Saved> = runCatching {
        val a = JSONArray(p.getString("recent", "[]"))
        (0 until a.length()).map { a.getJSONObject(it) }.map {
            Saved(it.optString("label"), it.optString("level"), it.optString("place"), it.optInt("dep"), it.optInt("rent"), it.optLong("at"))
        }
    }.getOrDefault(emptyList())

    fun addRecent(s: Saved) {
        val list = listOf(s) + recent().filterNot { it.place == s.place && it.dep == s.dep && it.rent == s.rent }
        val a = JSONArray()
        list.take(20).forEach {
            a.put(JSONObject().put("label", it.label).put("level", it.level).put("place", it.place).put("dep", it.dep).put("rent", it.rent).put("at", it.at))
        }
        p.edit().putString("recent", a.toString()).apply()
    }
}
