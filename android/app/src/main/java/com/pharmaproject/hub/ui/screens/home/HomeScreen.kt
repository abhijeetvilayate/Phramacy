package com.pharmaproject.hub.ui.screens.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.ui.components.SafetyBanner
import com.pharmaproject.hub.ui.theme.Teal50
import com.pharmaproject.hub.ui.theme.Teal700

data class PharmacyDomain(
    val id: String,
    val title: String,
    val subtitle: String,
    val sampleQuery: String,
    val icon: ImageVector
)

val PHARMACY_DOMAINS = listOf(
    PharmacyDomain(
        id = "pharmaceutics",
        title = "Pharmaceutics & NDDS",
        subtitle = "Solid lipid nanoparticles, hydrogels, liposomal & sustained release systems",
        sampleQuery = "curcumin solid lipid nanoparticles",
        icon = Icons.Default.Science
    ),
    PharmacyDomain(
        id = "pharmacology",
        title = "Pharmacology & Toxicology",
        subtitle = "In-vivo models, receptor assays, pharmacokinetics & safety profiling",
        sampleQuery = "metformin cardioprotective wistar rat",
        icon = Icons.Default.Biotech
    ),
    PharmacyDomain(
        id = "chemistry",
        title = "Pharmaceutical Chemistry",
        subtitle = "CADD, molecular docking, synthesis & structure-activity relationships",
        sampleQuery = "molecular docking EGFR quinazoline synthesis",
        icon = Icons.Default.BubbleChart
    ),
    PharmacyDomain(
        id = "pharmacognosy",
        title = "Pharmacognosy",
        subtitle = "Herbal standardization, HPTLC fingerprinting & phytochemical extraction",
        sampleQuery = "ashwagandha withanolide HPTLC standardization",
        icon = Icons.Default.LocalFlorist
    ),
    PharmacyDomain(
        id = "clinical",
        title = "Clinical Pharmacy",
        subtitle = "ADR monitoring, drug utilization cohorts & therapeutic drug monitoring",
        sampleQuery = "pharmacovigilance adverse drug reaction cohort",
        icon = Icons.Default.LocalHospital
    ),
    PharmacyDomain(
        id = "regulatory",
        title = "Regulatory Affairs",
        subtitle = "ICH stability guidelines, GMP validation, bioequivalence & dossier prep",
        sampleQuery = "ICH Q1A stability testing bioequivalence",
        icon = Icons.Default.AssignmentTurnedIn
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    onNavigateToSearch: (query: String, domain: String) -> Unit,
    modifier: Modifier = Modifier
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedDomainId by remember { mutableStateOf("") }
    var domainDropdownExpanded by remember { mutableStateOf(false) }

    val scrollState = rememberScrollState()

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            shape = RoundedCornerShape(20.dp),
            elevation = CardDefaults.cardElevation(2.dp)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    color = Teal50,
                    shape = RoundedCornerShape(50)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CheckCircle,
                            contentDescription = "Live",
                            tint = Teal700,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = "Europe PMC • OpenAlex • PubMed • PubChem",
                            style = MaterialTheme.typography.labelSmall,
                            color = Teal700,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp
                        )
                    }
                }

                Text(
                    text = "Turn Peer-Reviewed Pharmacy Literature into Actionable Lab Blueprints",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    lineHeight = 26.sp
                )

                Text(
                    text = "Search open biomedical repositories in real time, deduplicate DOIs, and extract structured reagents, analytical instruments, PubChem safety profiles, and IAEC/IRB regulatory checklists.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    lineHeight = 18.sp
                )

                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Search e.g. \"curcumin solid lipid nanoparticles\"...") },
                    leadingIcon = { Icon(imageVector = Icons.Default.Search, contentDescription = "Search") },
                    shape = RoundedCornerShape(12.dp),
                    singleLine = true
                )

                ExposedDropdownMenuBox(
                    expanded = domainDropdownExpanded,
                    onExpandedChange = { domainDropdownExpanded = !domainDropdownExpanded }
                ) {
                    OutlinedTextField(
                        value = PHARMACY_DOMAINS.find { it.id == selectedDomainId }?.title ?: "All Pharmacy Domains",
                        onValueChange = {},
                        readOnly = true,
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = domainDropdownExpanded) },
                        modifier = Modifier
                            .menuAnchor()
                            .fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp)
                    )
                    ExposedDropdownMenu(
                        expanded = domainDropdownExpanded,
                        onDismissRequest = { domainDropdownExpanded = false }
                    ) {
                        DropdownMenuItem(
                            text = { Text("All Pharmacy Domains") },
                            onClick = {
                                selectedDomainId = ""
                                domainDropdownExpanded = false
                            }
                        )
                        PHARMACY_DOMAINS.forEach { domain ->
                            DropdownMenuItem(
                                text = { Text(domain.title) },
                                onClick = {
                                    selectedDomainId = domain.id
                                    domainDropdownExpanded = false
                                }
                            )
                        }
                    }
                }

                Button(
                    onClick = {
                        if (searchQuery.isNotBlank()) {
                            onNavigateToSearch(searchQuery.trim(), selectedDomainId)
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Teal700)
                ) {
                    Icon(imageVector = Icons.Default.Search, contentDescription = "Search")
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Search Literature", fontWeight = FontWeight.Bold)
                }
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = "Domain-Filtered Topic Explorer",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "Tap a discipline to launch a curated search",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            PHARMACY_DOMAINS.forEach { domain ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(16.dp))
                        .clickable { onNavigateToSearch(domain.sampleQuery, domain.id) },
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            color = Teal50,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.size(44.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = domain.icon,
                                    contentDescription = domain.title,
                                    tint = Teal700,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = domain.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = domain.subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontSize = 11.sp,
                                maxLines = 2
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Explore: \"${domain.sampleQuery}\" →",
                                style = MaterialTheme.typography.labelSmall,
                                color = Teal700,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            }
        }

        SafetyBanner()
    }
}
