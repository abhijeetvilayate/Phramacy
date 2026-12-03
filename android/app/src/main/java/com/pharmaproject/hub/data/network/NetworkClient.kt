package com.pharmaproject.hub.data.network

import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object NetworkClient {

    // Base URL pointing to deployed backend service on Render
    var baseUrl: String = "https://phramacy.onrender.com/"

    private val cookieStore = mutableListOf<Cookie>()

    private val cookieJar = object : CookieJar {
        @Synchronized
        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            if (cookies.isNotEmpty()) {
                val newNames = cookies.map { it.name }.toSet()
                cookieStore.removeAll { it.name in newNames }
                cookieStore.addAll(cookies)
            }
        }

        @Synchronized
        override fun loadForRequest(url: HttpUrl): List<Cookie> {
            val now = System.currentTimeMillis()
            cookieStore.removeAll { it.expiresAt < now }
            return cookieStore.filter { it.matches(url) }
        }
    }

    private val loggingInterceptor = HttpLoggingInterceptor().apply {
        level = HttpLoggingInterceptor.Level.BODY
    }

    val okHttpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .cookieJar(cookieJar)
            .addInterceptor(loggingInterceptor)
            .connectTimeout(60, TimeUnit.SECONDS)
            .readTimeout(90, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS)
            .build()
    }

    private var retrofit: Retrofit? = null

    fun getApiService(customBaseUrl: String? = null): ApiService {
        val targetUrl = customBaseUrl ?: baseUrl
        if (retrofit == null || retrofit?.baseUrl().toString() != targetUrl) {
            retrofit = Retrofit.Builder()
                .baseUrl(targetUrl)
                .client(okHttpClient)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
        }
        return retrofit!!.create(ApiService::class.java)
    }

    fun clearCookies() {
        synchronized(cookieStore) {
            cookieStore.clear()
        }
    }
}
