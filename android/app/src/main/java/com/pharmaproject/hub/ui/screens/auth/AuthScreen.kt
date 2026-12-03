package com.pharmaproject.hub.ui.screens.auth

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.R
import com.pharmaproject.hub.ui.theme.Rose50
import com.pharmaproject.hub.ui.theme.Rose700
import com.pharmaproject.hub.ui.theme.Teal50
import com.pharmaproject.hub.ui.theme.Teal700
import com.pharmaproject.hub.viewmodel.AuthViewModel

enum class AuthMode {
    LOGIN, REGISTER, CHANGE_PASSWORD
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthScreen(
    viewModel: AuthViewModel,
    onSuccess: () -> Unit,
    modifier: Modifier = Modifier
) {
    val currentUser by viewModel.currentUser.collectAsState()
    val loading by viewModel.loading.collectAsState()
    val error by viewModel.error.collectAsState()
    val successMsg by viewModel.successMessage.collectAsState()

    var showChangePassword by remember { mutableStateOf(false) }
    var currentPassword by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }

    var mode by remember { mutableStateOf(AuthMode.LOGIN) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var role by remember { mutableStateOf("student") }
    var institution by remember { mutableStateOf("") }
    var registrationKey by remember { mutableStateOf("") }
    var roleDropdownExpanded by remember { mutableStateOf(false) }

    val scrollState = rememberScrollState()

    if (currentUser != null) {
        val user = currentUser!!
        Box(
            modifier = modifier
                .fillMaxSize()
                .padding(16.dp),
            contentAlignment = Alignment.TopCenter
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(scrollState),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Profile Header Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(20.dp),
                    elevation = CardDefaults.cardElevation(2.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Surface(
                                color = Teal700,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier.size(56.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.Person,
                                        contentDescription = "User Avatar",
                                        tint = MaterialTheme.colorScheme.onPrimary,
                                        modifier = Modifier.size(32.dp)
                                    )
                                }
                            }

                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = user.email,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Surface(
                                    color = Teal50,
                                    shape = RoundedCornerShape(50)
                                ) {
                                    Text(
                                        text = user.role.uppercase(),
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 2.dp),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Teal700,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }

                        Divider()

                        // Detailed User Info
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(
                                text = "Account Information",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.primary
                            )

                            UserInfoRow(
                                icon = Icons.Default.Email,
                                label = "Email / Username",
                                value = user.email
                            )

                            UserInfoRow(
                                icon = Icons.Default.School,
                                label = "Institution",
                                value = user.institution.ifBlank { "Not specified" }
                            )

                            UserInfoRow(
                                icon = Icons.Default.Badge,
                                label = "Role / Access Level",
                                value = user.role.replaceFirstChar { it.uppercase() }
                            )

                            UserInfoRow(
                                icon = Icons.Default.Key,
                                label = "User Account ID",
                                value = user.id
                            )

                            user.createdAt?.let { date ->
                                UserInfoRow(
                                    icon = Icons.Default.CalendarToday,
                                    label = "Account Created",
                                    value = date
                                )
                            }
                        }
                    }
                }

                // Security & Settings Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(20.dp),
                    elevation = CardDefaults.cardElevation(1.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Security Settings",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            TextButton(onClick = {
                                viewModel.clearError()
                                showChangePassword = !showChangePassword
                            }) {
                                Text(
                                    text = if (showChangePassword) "Cancel" else "Change Password",
                                    color = Teal700
                                )
                            }
                        }

                        if (showChangePassword) {
                            OutlinedTextField(
                                value = currentPassword,
                                onValueChange = { currentPassword = it },
                                label = { Text("Current Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true
                            )

                            OutlinedTextField(
                                value = newPassword,
                                onValueChange = { newPassword = it },
                                label = { Text("New Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true
                            )

                            OutlinedTextField(
                                value = confirmPassword,
                                onValueChange = { confirmPassword = it },
                                label = { Text("Confirm New Password") },
                                visualTransformation = PasswordVisualTransformation(),
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                singleLine = true
                            )

                            successMsg?.let { msg ->
                                Surface(color = Teal50, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                                    Text(text = msg, modifier = Modifier.padding(10.dp), style = MaterialTheme.typography.bodySmall, color = Teal700)
                                }
                            }

                            error?.let { err ->
                                Surface(color = Rose50, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                                    Text(text = err, modifier = Modifier.padding(10.dp), style = MaterialTheme.typography.bodySmall, color = Rose700)
                                }
                            }

                            Button(
                                onClick = {
                                    viewModel.clearError()
                                    if (newPassword == confirmPassword) {
                                        viewModel.changePassword(user.email, currentPassword, newPassword) {
                                            currentPassword = ""
                                            newPassword = ""
                                            confirmPassword = ""
                                            showChangePassword = false
                                        }
                                    }
                                },
                                enabled = !loading && currentPassword.isNotBlank() && newPassword.isNotBlank() && newPassword == confirmPassword,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = Teal700)
                            ) {
                                Text("Update Password")
                            }
                        }
                    }
                }

                // Sign Out Button
                Button(
                    onClick = { viewModel.logout {} },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Rose700)
                ) {
                    Icon(imageVector = Icons.AutoMirrored.Filled.Logout, contentDescription = "Sign Out")
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Sign Out of Account")
                }
            }
        }
        return
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(scrollState),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            shape = RoundedCornerShape(20.dp),
            elevation = CardDefaults.cardElevation(2.dp)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.size(48.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(4.dp)) {
                            Icon(
                                painter = painterResource(id = R.drawable.app_logo),
                                contentDescription = "PHRAMELYX Logo",
                                tint = Color.Unspecified,
                                modifier = Modifier.fillMaxSize()
                            )
                        }
                    }
                    Column {
                        Text(
                            text = when (mode) {
                                AuthMode.LOGIN -> "Sign In to PHRAMELYX"
                                AuthMode.REGISTER -> "Register Account"
                                AuthMode.CHANGE_PASSWORD -> "Change Account Password"
                            },
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Authenticated access required for literature search & blueprints",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 11.sp
                        )
                    }
                }

                Divider()

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Username / Email") },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text(if (mode == AuthMode.CHANGE_PASSWORD) "Current Password" else "Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true
                )

                if (mode == AuthMode.CHANGE_PASSWORD) {
                    OutlinedTextField(
                        value = newPassword,
                        onValueChange = { newPassword = it },
                        label = { Text("New Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true
                    )

                    OutlinedTextField(
                        value = confirmPassword,
                        onValueChange = { confirmPassword = it },
                        label = { Text("Confirm New Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true
                    )
                }

                if (mode == AuthMode.REGISTER) {
                    ExposedDropdownMenuBox(
                        expanded = roleDropdownExpanded,
                        onExpandedChange = { roleDropdownExpanded = !roleDropdownExpanded }
                    ) {
                        OutlinedTextField(
                            value = role.replaceFirstChar { it.uppercase() },
                            onValueChange = {},
                            readOnly = true,
                            label = { Text("Role") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = roleDropdownExpanded) },
                            modifier = Modifier.menuAnchor().fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        )
                        ExposedDropdownMenu(
                            expanded = roleDropdownExpanded,
                            onDismissRequest = { roleDropdownExpanded = false }
                        ) {
                            DropdownMenuItem(text = { Text("Student") }, onClick = { role = "student"; roleDropdownExpanded = false })
                            DropdownMenuItem(text = { Text("Faculty") }, onClick = { role = "faculty"; roleDropdownExpanded = false })
                        }
                    }

                    OutlinedTextField(
                        value = institution,
                        onValueChange = { institution = it },
                        label = { Text("Institution (e.g. NIPER / ICT)") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true
                    )

                    OutlinedTextField(
                        value = registrationKey,
                        onValueChange = { registrationKey = it },
                        label = { Text("Special Registration Key") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        singleLine = true
                    )
                }

                successMsg?.let { msg ->
                    Surface(color = Teal50, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Text(text = msg, modifier = Modifier.padding(10.dp), style = MaterialTheme.typography.bodySmall, color = Teal700)
                    }
                }

                error?.let { err ->
                    Surface(color = Rose50, shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Text(text = err, modifier = Modifier.padding(10.dp), style = MaterialTheme.typography.bodySmall, color = Rose700)
                    }
                }

                Button(
                    onClick = {
                        viewModel.clearError()
                        val cleanEmail = email.trim()
                        when (mode) {
                            AuthMode.LOGIN -> viewModel.login(cleanEmail, password, onSuccess)
                            AuthMode.REGISTER -> viewModel.register(cleanEmail, password, role, institution, registrationKey, onSuccess)
                            AuthMode.CHANGE_PASSWORD -> {
                                if (newPassword == confirmPassword) {
                                    viewModel.changePassword(cleanEmail, password, newPassword) { mode = AuthMode.LOGIN }
                                }
                            }
                        }
                    },
                    enabled = !loading && email.isNotBlank() && password.isNotBlank(),
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Teal700)
                ) {
                    if (loading) {
                        CircularProgressIndicator(color = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(20.dp))
                    } else {
                        Icon(imageVector = Icons.Default.Lock, contentDescription = "Lock")
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = when (mode) {
                                AuthMode.LOGIN -> "Sign In"
                                AuthMode.REGISTER -> "Create Account"
                                AuthMode.CHANGE_PASSWORD -> "Update Password"
                            }
                        )
                    }
                }

                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (mode == AuthMode.LOGIN) {
                        TextButton(onClick = { viewModel.clearError(); mode = AuthMode.CHANGE_PASSWORD }) {
                            Text("Change Password", style = MaterialTheme.typography.labelMedium)
                        }
                        TextButton(onClick = { viewModel.clearError(); mode = AuthMode.REGISTER }) {
                            Text("Register New Account", style = MaterialTheme.typography.labelMedium, color = Teal700)
                        }
                    } else {
                        TextButton(onClick = { viewModel.clearError(); mode = AuthMode.LOGIN }) {
                            Text("Back to Sign In", style = MaterialTheme.typography.labelMedium, color = Teal700)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun UserInfoRow(
    icon: ImageVector,
    label: String,
    value: String
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(20.dp)
        )
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium
            )
        }
    }
}
