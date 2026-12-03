package com.pharmaproject.hub.ui.navigation

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.R
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.*
import androidx.navigation.navArgument
import com.pharmaproject.hub.ui.screens.auth.AuthScreen
import com.pharmaproject.hub.ui.screens.blueprint.BlueprintScreen
import com.pharmaproject.hub.ui.screens.dashboard.DashboardScreen
import com.pharmaproject.hub.ui.screens.home.HomeScreen
import com.pharmaproject.hub.ui.screens.search.SearchScreen
import com.pharmaproject.hub.ui.theme.Teal700
import com.pharmaproject.hub.viewmodel.*
import java.net.URLDecoder
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

sealed class Screen(val route: String, val title: String, val icon: ImageVector) {
    object Home : Screen("home", "Home", Icons.Default.Home)
    object Search : Screen("search?q={q}&domain={domain}", "Search", Icons.Default.Search)
    object Dashboard : Screen("dashboard", "Dashboard", Icons.Default.Dashboard)
    object Auth : Screen("auth", "Account", Icons.Default.Person)

    fun createSearchRoute(q: String = "", domain: String = ""): String {
        val encodedQ = URLEncoder.encode(q, StandardCharsets.UTF_8.toString())
        val encodedD = URLEncoder.encode(domain, StandardCharsets.UTF_8.toString())
        return "search?q=$encodedQ&domain=$encodedD"
    }

    companion object {
        fun createBlueprintRoute(doi: String): String {
            val encodedDoi = URLEncoder.encode(doi, StandardCharsets.UTF_8.toString())
            return "blueprint/$encodedDoi"
        }
    }
}

val BottomNavItems = listOf(
    Screen.Home,
    Screen.Search,
    Screen.Dashboard,
    Screen.Auth
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainAppScaffold(
    authViewModel: AuthViewModel,
    searchViewModel: SearchViewModel,
    blueprintViewModel: BlueprintViewModel,
    dashboardViewModel: DashboardViewModel
) {
    val currentUser by authViewModel.currentUser.collectAsState()
    val loading by authViewModel.loading.collectAsState()

    if (loading && currentUser == null) {
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                CircularProgressIndicator(color = Teal700)
                Text(
                    text = "Verifying session...",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        return
    }

    if (currentUser == null) {
        Scaffold(
            topBar = {
                CenterAlignedTopAppBar(
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                painter = painterResource(id = R.drawable.app_logo),
                                contentDescription = "Logo",
                                tint = Color.Unspecified,
                                modifier = Modifier.size(32.dp)
                            )
                            Text(
                                text = "PHRAMELYX",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = Teal700
                            )
                        }
                    },
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                )
            }
        ) { innerPadding ->
            AuthScreen(
                viewModel = authViewModel,
                onSuccess = {
                    authViewModel.checkSession()
                },
                modifier = Modifier.padding(innerPadding)
            )
        }
        return
    }

    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            painter = painterResource(id = R.drawable.app_logo),
                            contentDescription = "Logo",
                            tint = Color.Unspecified,
                            modifier = Modifier.size(32.dp)
                        )
                        Text(
                            text = "PHRAMELYX",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = Teal700
                        )
                    }
                },
                colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                    containerColor = MaterialTheme.colorScheme.surface
                )
            )
        },
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                BottomNavItems.forEach { screen ->
                    val selected = currentDestination?.route?.startsWith(screen.route.split("?")[0]) == true
                    NavigationBarItem(
                        selected = selected,
                        onClick = {
                            navController.navigate(screen.route) {
                                popUpTo(navController.graph.findStartDestination().id) {
                                    saveState = true
                                }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(imageVector = screen.icon, contentDescription = screen.title) },
                        label = { Text(screen.title) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Teal700,
                            selectedTextColor = Teal700
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = Screen.Home.route,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable(Screen.Home.route) {
                HomeScreen(
                    onNavigateToSearch = { query, domain ->
                        searchViewModel.executeSearch(query, domain)
                        navController.navigate(Screen.Search.createSearchRoute(query, domain))
                    }
                )
            }

            composable(
                route = Screen.Search.route,
                arguments = listOf(
                    navArgument("q") { type = NavType.StringType; defaultValue = "" },
                    navArgument("domain") { type = NavType.StringType; defaultValue = "" }
                )
            ) { backStackEntry ->
                val qParam = backStackEntry.arguments?.getString("q") ?: ""
                val dParam = backStackEntry.arguments?.getString("domain") ?: ""

                val initialQ = URLDecoder.decode(qParam, StandardCharsets.UTF_8.toString())
                val initialD = URLDecoder.decode(dParam, StandardCharsets.UTF_8.toString())

                if (initialQ.isNotBlank()) {
                    searchViewModel.executeSearch(initialQ, initialD)
                }

                SearchScreen(
                    viewModel = searchViewModel,
                    onNavigateToBlueprint = { doi ->
                        navController.navigate(Screen.createBlueprintRoute(doi))
                    }
                )
            }

            composable(
                route = "blueprint/{doi}",
                arguments = listOf(navArgument("doi") { type = NavType.StringType })
            ) { backStackEntry ->
                val rawDoi = backStackEntry.arguments?.getString("doi") ?: ""
                val doi = URLDecoder.decode(rawDoi, StandardCharsets.UTF_8.toString())

                BlueprintScreen(
                    doi = doi,
                    viewModel = blueprintViewModel,
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToDashboard = { navController.navigate(Screen.Dashboard.route) }
                )
            }

            composable(Screen.Dashboard.route) {
                DashboardScreen(
                    authViewModel = authViewModel,
                    dashboardViewModel = dashboardViewModel,
                    onNavigateToBlueprint = { doi ->
                        navController.navigate(Screen.createBlueprintRoute(doi))
                    },
                    onNavigateToLogin = {
                        navController.navigate(Screen.Auth.route)
                    }
                )
            }

            composable(Screen.Auth.route) {
                AuthScreen(
                    viewModel = authViewModel,
                    onSuccess = {
                        navController.navigate(Screen.Home.route) {
                            popUpTo(Screen.Home.route) { inclusive = true }
                        }
                    }
                )
            }
        }
    }
}
