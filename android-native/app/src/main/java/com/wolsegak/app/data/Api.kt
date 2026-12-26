package com.wolsegak.app.data

import android.webkit.CookieManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** 월세각 서버(웹과 같은 데이터·API). 로그인 쿠키는 앱 안 웹뷰와 함께 쓴다. */
object Api {
    const val BASE = "https://www.wolsegak.com"

    fun enc(s: String): String = URLEncoder.encode(s, "UTF-8")

    suspend fun text(path: String): String = withContext(Dispatchers.IO) {
        val url = if (path.startsWith("http")) path else BASE + path
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 10_000
        c.readTimeout = 20_000
        c.setRequestProperty("Accept", "application/json")
        c.setRequestProperty("User-Agent", "WolsegakApp/2 (Android)")
        runCatching { CookieManager.getInstance().getCookie(BASE) }.getOrNull()?.let {
            if (it.isNotBlank()) c.setRequestProperty("Cookie", it)
        }
        try {
            val code = c.responseCode
            val body = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code !in 200..299) throw ApiError(code, body)
            body
        } finally {
            c.disconnect()
        }
    }

    suspend fun obj(path: String): JSONObject = JSONObject(text(path))
    suspend fun arr(path: String): JSONArray = JSONArray(text(path))
}

class ApiError(val code: Int, body: String) : Exception("HTTP $code ${body.take(120)}")
