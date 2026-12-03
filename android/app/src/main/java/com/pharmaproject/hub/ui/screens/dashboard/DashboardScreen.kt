package com.pharmaproject.hub.ui.screens.dashboard

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.data.network.NetworkClient
import com.pharmaproject.hub.ui.components.ProtocolStepper
import com.pharmaproject.hub.ui.components.SafetyBanner
import com.pharmaproject.hub.ui.theme.Rose700
import com.pharmaproject.hub.ui.theme.Teal700
import com.pharmaproject.hub.viewmodel.AuthViewModel
import com.pharmaproject.hub.viewmodel.DashboardViewModel

@Composable
fun DashboardScreen(
    authViewModel: AuthViewModel,
    dashboardViewModel: DashboardViewModel,
    onNavigateToBlueprint: (doi: String) -> Unit,
    onNavigateToLogin: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val currentUser by authViewModel.currentUser.collectAsState()
    val projects by dashboardViewModel.projects.collectAsState()
    val loading by dashboardViewModel.loading.collectAsState()
    val notesMap by dashboardViewModel.notesMap.collectAsState()

    LaunchedEffect(currentUser) {
        if (currentUser != null) {
            dashboardViewModel.loadProjects()
        }
    }

    if (currentUser == null) {
        Box(
            modifier = modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Icon(imageVector = Icons.Default.Lock, contentDescription = "Auth Required", modifier = Modifier.size(48.dp), tint = Teal700)
                Text(text = "Authentication Required", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(text = "Please sign in to access your saved thesis workspaces and lab notes.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Button(
                    onClick = onNavigateToLogin,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Teal700)
                ) {
                    Text("Go to Sign In")
                }
            }
        }
        return
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            shape = RoundedCornerShape(16.dp),
            elevation = CardDefaults.cardElevation(1.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(text = "Saved Thesis Workspaces", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(
                        text = "${currentUser?.email} • ${currentUser?.role?.uppercase()} • ${currentUser?.institution}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 11.sp
                    )
                }

                IconButton(
                    onClick = {
                        authViewModel.logout { onNavigateToLogin() }
                    }
                ) {
                    Icon(imageVector = Icons.Default.Logout, contentDescription = "Sign Out", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }

        SafetyBanner()

        if (loading) {
            Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = Teal700)
            }
        }

        if (!loading && projects.isEmpty()) {
            Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                Text(
                    text = "No saved blueprints yet. Search literature to save a project.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            items(projects, key = { it.id }) { proj ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp)),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(text = "DOI: ${proj.doi}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(text = proj.paperTitle, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { onNavigateToBlueprint(proj.doi) },
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Open Blueprint", fontSize = 11.sp)
                            }

                            Button(
                                onClick = {
                                    val docxUrl = "${NetworkClient.baseUrl}api/v1/projects/${proj.id}/export/docx"
                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(docxUrl))
                                    context.startActivity(intent)
                                },
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Teal700),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Export DOCX", fontSize = 11.sp)
                            }

                            IconButton(
                                onClick = { dashboardViewModel.deleteProject(proj.id) }
                            ) {
                                Icon(imageVector = Icons.Default.Delete, contentDescription = "Delete", tint = Rose700)
                            }
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("Custom Reagent Quantities & Lab Notes", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                            OutlinedTextField(
                                value = notesMap[proj.id] ?: "",
                                onValueChange = { dashboardViewModel.updateNotesDraft(proj.id, it) },
                                modifier = Modifier.fillMaxWidth(),
                                placeholder = { Text("Record batch weights, HPLC retention times...") },
                                shape = RoundedCornerShape(10.dp)
                            )
                            Button(
                                onClick = { dashboardViewModel.saveNotes(proj.id) },
                                modifier = Modifier.align(Alignment.End),
                                shape = RoundedCornerShape(8.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.secondary)
                            ) {
                                Icon(imageVector = Icons.Default.Save, contentDescription = "Save Notes", modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Save Notes", fontSize = 11.sp)
                            }
                        }

                        ProtocolStepper(
                            steps = proj.blueprint.executionSteps,
                            checklistState = proj.checklistState,
                            onToggleStep = { stepKey -> dashboardViewModel.toggleProjectChecklistStep(proj, stepKey) }
                        )
                    }
                }
            }
        }
    }
}
