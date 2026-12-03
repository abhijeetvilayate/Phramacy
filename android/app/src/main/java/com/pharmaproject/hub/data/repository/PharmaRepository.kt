package com.pharmaproject.hub.data.repository

import com.pharmaproject.hub.data.model.*
import com.pharmaproject.hub.data.network.NetworkClient

class PharmaRepository {

    private val api = NetworkClient.getApiService()

    private fun parseError(e: Exception): Exception {
        if (e is retrofit2.HttpException) {
            val code = e.code()
            val errorBody = try { e.response()?.errorBody()?.string() } catch (_: Exception) { null }
            if (!errorBody.isNullOrBlank()) {
                try {
                    val json = com.google.gson.JsonParser.parseString(errorBody)
                    if (json.isJsonObject) {
                        val obj = json.asJsonObject
                        if (obj.has("detail")) {
                            val detail = obj.get("detail")
                            if (detail.isJsonPrimitive) {
                                val msg = detail.asString
                                return Exception(formatFriendlyMessage(msg))
                            } else if (detail.isJsonArray && detail.asJsonArray.size() > 0) {
                                val firstErr = detail.asJsonArray.get(0).asJsonObject
                                if (firstErr.has("msg")) {
                                    return Exception(formatFriendlyMessage(firstErr.get("msg").asString))
                                }
                            }
                        } else if (obj.has("message")) {
                            return Exception(formatFriendlyMessage(obj.get("message").asString))
                        }
                    }
                } catch (_: Exception) {}
            }
            return Exception(getFriendlyHttpError(code))
        }

        return when (e) {
            is java.net.UnknownHostException -> Exception("Unable to connect to the server. Please check your internet connection.")
            is java.net.SocketTimeoutException -> Exception("The server took too long to respond. Please try again in a few moments.")
            is java.net.ConnectException -> Exception("Could not reach the server. Please verify your internet connection.")
            is javax.net.ssl.SSLException -> Exception("Secure connection failed. Please check your device time and internet settings.")
            is java.io.IOException -> Exception("Network error occurred. Please check your connection and try again.")
            else -> Exception(
                e.message?.takeIf { it.isNotBlank() && !it.contains("HTTP") && !it.contains("java.") }
                    ?: "An unexpected error occurred. Please try again."
            )
        }
    }

    private fun getFriendlyHttpError(code: Int): String {
        return when (code) {
            400 -> "The request contained invalid data. Please check your entries."
            401 -> "Incorrect email or password, or your session has expired. Please sign in again."
            403 -> "Access denied. You do not have permission to perform this action."
            404 -> "The requested content or blueprint could not be found."
            422 -> "Invalid input provided. Please check your details and try again."
            429 -> "Too many requests. Please wait a moment before trying again."
            500, 502, 503, 504 -> "The server is temporarily unavailable or starting up. Please try again in a few seconds."
            else -> "Unable to complete request (Code: $code). Please try again."
        }
    }

    private fun formatFriendlyMessage(rawMessage: String): String {
        val lower = rawMessage.lowercase()
        return when {
            "invalid credentials" in lower || "incorrect password" in lower || "user not found" in lower ->
                "Incorrect email or password. Please try again or create an account."
            "already exists" in lower || "email registered" in lower ->
                "An account with this email already exists. Please sign in instead."
            "session expired" in lower || "not authenticated" in lower ->
                "Your session has expired. Please sign in again."
            "field required" in lower || "value_error" in lower ->
                "Please fill in all required fields correctly."
            else -> rawMessage
        }
    }

    suspend fun getCurrentSession(): UserProfile? {
        return try {
            val response = api.getCurrentSession()
            if (response.authenticated) response.user else null
        } catch (e: Exception) {
            null
        }
    }

    suspend fun login(email: String, password: String): Result<UserProfile> {
        return try {
            val profile = api.login(LoginRequest(email, password))
            Result.success(profile)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun register(
        email: String,
        password: String,
        role: String,
        institution: String,
        registrationKey: String
    ): Result<UserProfile> {
        return try {
            val profile = api.register(
                RegisterRequest(email, password, role, institution, registrationKey)
            )
            Result.success(profile)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun logout(): Result<Unit> {
        return try {
            api.logout()
            NetworkClient.clearCookies()
            Result.success(Unit)
        } catch (e: Exception) {
            NetworkClient.clearCookies()
            Result.success(Unit)
        }
    }

    suspend fun changePassword(
        email: String,
        currentPassword: String,
        newPassword: String
    ): Result<String> {
        return try {
            val resp = api.changePassword(
                ChangePasswordRequest(email, currentPassword, newPassword)
            )
            Result.success(resp.message ?: "Password updated successfully.")
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun searchPapers(
        query: String,
        domain: String? = null,
        limit: Int = 12
    ): Result<SearchResponse> {
        return try {
            val response = api.searchPapers(query, if (domain.isNullOrEmpty()) null else domain, limit)
            Result.success(response)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun getBlueprint(doi: String, forceRefresh: Boolean = false): Result<BlueprintResponse> {
        return try {
            if (forceRefresh) {
                val resp = api.generateBlueprint(GenerateBlueprintRequest(doi = doi, forceRefresh = true))
                Result.success(resp)
            } else {
                try {
                    val cached = api.getCachedBlueprint(doi)
                    Result.success(cached)
                } catch (cachedErr: Exception) {
                    val generated = api.generateBlueprint(GenerateBlueprintRequest(doi = doi))
                    Result.success(generated)
                }
            }
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun listProjects(): Result<List<UserProject>> {
        return try {
            val list = api.listProjects()
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun saveProject(
        blueprintId: String,
        customNotes: String? = null,
        checklistState: Map<String, Boolean>? = null
    ): Result<UserProject> {
        return try {
            val project = api.saveProject(
                SaveProjectRequest(blueprintId, customNotes, checklistState)
            )
            Result.success(project)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun updateProject(
        projectId: String,
        customNotes: String? = null,
        checklistState: Map<String, Boolean>? = null
    ): Result<UserProject> {
        return try {
            val updated = api.updateProject(
                projectId,
                UpdateProjectRequest(customNotes, checklistState)
            )
            Result.success(updated)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }

    suspend fun deleteProject(projectId: String): Result<Unit> {
        return try {
            api.deleteProject(projectId)
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(parseError(e))
        }
    }
}