package com.pharmaproject.hub

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import com.pharmaproject.hub.ui.navigation.MainAppScaffold
import com.pharmaproject.hub.ui.theme.PharmaProjectHubTheme
import com.pharmaproject.hub.viewmodel.AuthViewModel
import com.pharmaproject.hub.viewmodel.BlueprintViewModel
import com.pharmaproject.hub.viewmodel.DashboardViewModel
import com.pharmaproject.hub.viewmodel.SearchViewModel

class MainActivity : ComponentActivity() {

    private val authViewModel: AuthViewModel by viewModels()
    private val searchViewModel: SearchViewModel by viewModels()
    private val blueprintViewModel: BlueprintViewModel by viewModels()
    private val dashboardViewModel: DashboardViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            PharmaProjectHubTheme {
                MainAppScaffold(
                    authViewModel = authViewModel,
                    searchViewModel = searchViewModel,
                    blueprintViewModel = blueprintViewModel,
                    dashboardViewModel = dashboardViewModel
                )
            }
        }
    }
}
