package com.pharmaproject.hub.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.pharmaproject.hub.data.model.*
import com.pharmaproject.hub.data.repository.PharmaRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class AuthViewModel(private val repository: PharmaRepository = PharmaRepository()) : ViewModel() {
    private val _currentUser = MutableStateFlow<UserProfile?>(null)
    val currentUser: StateFlow<UserProfile?> = _currentUser.asStateFlow()

    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading.asStateFlow()

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    private val _successMessage = MutableStateFlow<String?>(null)
    val successMessage: StateFlow<String?> = _successMessage.asStateFlow()

    init {
        checkSession()
    }

    fun checkSession() {
        viewModelScope.launch {
            _loading.value = true
            _currentUser.value = repository.getCurrentSession()
            _loading.value = false
        }
    }

    fun login(email: String, password: String, onComplete: () -> Unit) {
        viewModelScope.launch {
            _loading.value = true
            _error.value = null
            repository.login(email, password)
                .onSuccess { profile ->
                    _currentUser.value = profile
                    onComplete()
                }
                .onFailure { err ->
                    _error.value = err.message ?: "Login failed"
                }
            _loading.value = false
        }
    }

    fun register(
        email: String,
        password: String,
        role: String,
        institution: String,
        registrationKey: String,
        onComplete: () -> Unit
    ) {
        viewModelScope.launch {
            _loading.value = true
            _error.value = null
            repository.register(email, password, role, institution, registrationKey)
                .onSuccess { profile ->
                    _currentUser.value = profile
                    onComplete()
                }
                .onFailure { err ->
                    _error.value = err.message ?: "Registration failed"
                }
            _loading.value = false
        }
    }

    fun changePassword(email: String, currentPass: String, newPass: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _loading.value = true
            _error.value = null
            _successMessage.value = null
            repository.changePassword(email, currentPass, newPass)
                .onSuccess { msg ->
                    _successMessage.value = msg
                    onSuccess()
                }
                .onFailure { err ->
                    _error.value = err.message ?: "Failed to change password"
                }
            _loading.value = false
        }
    }

    fun logout(onComplete: () -> Unit) {
        viewModelScope.launch {
            repository.logout()
            _currentUser.value = null
            onComplete()
        }
    }

    fun clearError() {
        _error.value = null
        _successMessage.value = null
    }
}

class SearchViewModel(private val repository: PharmaRepository = PharmaRepository()) : ViewModel() {
    private val _query = MutableStateFlow("")
    val query: StateFlow<String> = _query.asStateFlow()

    private val _selectedDomain = MutableStateFlow("")
    val selectedDomain: StateFlow<String> = _selectedDomain.asStateFlow()

    private val _results = MutableStateFlow<List<PaperResult>>(emptyList())
    val results: StateFlow<List<PaperResult>> = _results.asStateFlow()

    private val _isCached = MutableStateFlow(false)
    val isCached: StateFlow<Boolean> = _isCached.asStateFlow()

    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading.asStateFlow()

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    fun updateQuery(q: String) {
        _query.value = q
    }

    fun updateDomain(d: String) {
        _selectedDomain.value = d
    }

    fun executeSearch(q: String? = null, domain: String? = null) {
        val queryToRun = q ?: _query.value
        val domainToRun = domain ?: _selectedDomain.value
        if (queryToRun.isBlank()) return

        _query.value = queryToRun
        _selectedDomain.value = domainToRun

        viewModelScope.launch {
            _loading.value = true
            _error.value = null
            repository.searchPapers(queryToRun, domainToRun)
                .onSuccess { response ->
                    _results.value = response.results
                    _isCached.value = response.cached
                }
                .onFailure { err ->
                    _error.value = err.message ?: "Search failed"
                }
            _loading.value = false
        }
    }
}

class BlueprintViewModel(private val repository: PharmaRepository = PharmaRepository()) : ViewModel() {
    private val _blueprintResponse = MutableStateFlow<BlueprintResponse?>(null)
    val blueprintResponse: StateFlow<BlueprintResponse?> = _blueprintResponse.asStateFlow()

    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading.asStateFlow()

    private val _stageMessage = MutableStateFlow("Extracting research blueprint...")
    val stageMessage: StateFlow<String> = _stageMessage.asStateFlow()

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    private val _checklistState = MutableStateFlow<Map<String, Boolean>>(emptyMap())
    val checklistState: StateFlow<Map<String, Boolean>> = _checklistState.asStateFlow()

    private val _saveStatus = MutableStateFlow<String?>(null)
    val saveStatus: StateFlow<String?> = _saveStatus.asStateFlow()

    fun loadBlueprint(doi: String, forceRefresh: Boolean = false) {
        viewModelScope.launch {
            _loading.value = true
            _error.value = null
            _saveStatus.value = null
            _stageMessage.value = if (forceRefresh) "Regenerating blueprint via Gemini AI..." else "Retrieving cached or generating blueprint..."

            repository.getBlueprint(doi, forceRefresh)
                .onSuccess { response ->
                    _blueprintResponse.value = response
                }
                .onFailure { err ->
                    _error.value = err.message ?: "Failed to generate blueprint"
                }
            _loading.value = false
        }
    }

    fun toggleChecklistStep(stepKey: String) {
        val current = _checklistState.value.toMutableMap()
        current[stepKey] = !(current[stepKey] ?: false)
        _checklistState.value = current
    }

    fun saveToDashboard(onSuccess: () -> Unit) {
        val bp = _blueprintResponse.value ?: return
        viewModelScope.launch {
            _saveStatus.value = "Saving..."
            repository.saveProject(
                blueprintId = bp.id,
                checklistState = _checklistState.value
            ).onSuccess {
                _saveStatus.value = "Saved to Dashboard"
                onSuccess()
            }.onFailure { err ->
                _saveStatus.value = err.message ?: "Failed to save project"
            }
        }
    }
}

class DashboardViewModel(private val repository: PharmaRepository = PharmaRepository()) : ViewModel() {
    private val _projects = MutableStateFlow<List<UserProject>>(emptyList())
    val projects: StateFlow<List<UserProject>> = _projects.asStateFlow()

    private val _loading = MutableStateFlow(false)
    val loading: StateFlow<Boolean> = _loading.asStateFlow()

    private val _notesMap = MutableStateFlow<Map<String, String>>(emptyMap())
    val notesMap: StateFlow<Map<String, String>> = _notesMap.asStateFlow()

    fun loadProjects() {
        viewModelScope.launch {
            _loading.value = true
            repository.listProjects()
                .onSuccess { list ->
                    _projects.value = list
                    val map = list.associate { it.id to it.customNotes }
                    _notesMap.value = map
                }
                .onFailure {
                    _projects.value = emptyList()
                }
            _loading.value = false
        }
    }

    fun updateNotesDraft(projectId: String, notes: String) {
        val current = _notesMap.value.toMutableMap()
        current[projectId] = notes
        _notesMap.value = current
    }

    fun saveNotes(projectId: String) {
        val notes = _notesMap.value[projectId] ?: ""
        viewModelScope.launch {
            repository.updateProject(projectId, customNotes = notes)
                .onSuccess { updated ->
                    _projects.value = _projects.value.map { if (it.id == updated.id) updated else it }
                }
        }
    }

    fun toggleProjectChecklistStep(project: UserProject, stepKey: String) {
        val currentChecklist = project.checklistState.toMutableMap()
        currentChecklist[stepKey] = !(currentChecklist[stepKey] ?: false)
        viewModelScope.launch {
            repository.updateProject(project.id, checklistState = currentChecklist)
                .onSuccess { updated ->
                    _projects.value = _projects.value.map { if (it.id == updated.id) updated else it }
                }
        }
    }

    fun deleteProject(projectId: String) {
        viewModelScope.launch {
            repository.deleteProject(projectId)
                .onSuccess {
                    _projects.value = _projects.value.filter { it.id != projectId }
                }
        }
    }
}
