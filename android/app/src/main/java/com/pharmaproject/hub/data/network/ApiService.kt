package com.pharmaproject.hub.data.network

import com.pharmaproject.hub.data.model.*
import retrofit2.Response
import retrofit2.http.*

interface ApiService {

    @GET("api/v1/search")
    suspend fun searchPapers(
        @Query("q") query: String,
        @Query("domain") domain: String? = null,
        @Query("limit") limit: Int = 12
    ): SearchResponse

    @POST("api/v1/blueprint/generate")
    suspend fun generateBlueprint(
        @Body request: GenerateBlueprintRequest
    ): BlueprintResponse

    @GET("api/v1/blueprint/{doi}")
    suspend fun getCachedBlueprint(
        @Path("doi", encoded = true) doi: String
    ): BlueprintResponse

    @GET("api/v1/auth/session")
    suspend fun getCurrentSession(): SessionResponse

    @POST("api/v1/auth/login")
    suspend fun login(
        @Body request: LoginRequest
    ): UserProfile

    @POST("api/v1/auth/register")
    suspend fun register(
        @Body request: RegisterRequest
    ): UserProfile

    @POST("api/v1/auth/logout")
    suspend fun logout(): StatusResponse

    @POST("api/v1/auth/change-password")
    suspend fun changePassword(
        @Body request: ChangePasswordRequest
    ): StatusResponse

    @GET("api/v1/projects")
    suspend fun listProjects(): List<UserProject>

    @POST("api/v1/projects")
    suspend fun saveProject(
        @Body request: SaveProjectRequest
    ): UserProject

    @PATCH("api/v1/projects/{projectId}")
    suspend fun updateProject(
        @Path("projectId") projectId: String,
        @Body request: UpdateProjectRequest
    ): UserProject

    @DELETE("api/v1/projects/{projectId}")
    suspend fun deleteProject(
        @Path("projectId") projectId: String
    ): Response<Unit>
}
