package com.pharmaproject.hub.ui.screens.blueprint

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.data.model.MaterialItem
import com.pharmaproject.hub.ui.components.ChemicalModal
import com.pharmaproject.hub.ui.components.ProtocolStepper
import com.pharmaproject.hub.ui.components.RequirementsTab
import com.pharmaproject.hub.ui.components.SafetyBanner
import com.pharmaproject.hub.ui.theme.Teal50
import com.pharmaproject.hub.ui.theme.Teal700
import com.pharmaproject.hub.viewmodel.BlueprintViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BlueprintScreen(
    doi: String,
    viewModel: BlueprintViewModel,
    onNavigateBack: () -> Unit,
    onNavigateToDashboard: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current

    val data by viewModel.blueprintResponse.collectAsState()
    val loading by viewModel.loading.collectAsState()
    val stageMsg by viewModel.stageMessage.collectAsState()
    val error by viewModel.error.collectAsState()
    val checklistState by viewModel.checklistState.collectAsState()
    val saveStatus by viewModel.saveStatus.collectAsState()

    var selectedTab by remember { mutableStateOf(0) } // 0: Summary, 1: Requirements, 2: Protocol
    var selectedMaterial by remember { mutableStateOf<MaterialItem?>(null) }

    LaunchedEffect(doi) {
        viewModel.loadBlueprint(doi)
    }

    val scrollState = rememberScrollState()

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(
                onClick = onNavigateBack,
                contentPadding = PaddingValues(0.dp)
            ) {
                Icon(imageVector = Icons.Default.ArrowBack, contentDescription = "Back", modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Back to Search")
            }

            Text(
                text = "DOI: $doi",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        SafetyBanner(disclaimer = data?.blueprint?.safetyDisclaimer)

        if (loading) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(32.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CircularProgressIndicator(color = Teal700)
                    Text(
                        text = stageMsg,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }

        error?.let { err ->
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(text = "Blueprint Generation Halted", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(text = err, style = MaterialTheme.typography.bodySmall)
                    Button(
                        onClick = { viewModel.loadBlueprint(doi, forceRefresh = true) },
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                    ) {
                        Icon(imageVector = Icons.Default.Refresh, contentDescription = "Retry")
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Retry Generation")
                    }
                }
            }
        }

        data?.let { response ->
            val bp = response.blueprint

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                shape = RoundedCornerShape(16.dp),
                elevation = CardDefaults.cardElevation(1.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(color = Teal50, shape = RoundedCornerShape(6.dp)) {
                            Text(
                                text = if (response.cached) "PostgreSQL Cache" else "Newly Generated",
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                style = MaterialTheme.typography.labelSmall,
                                color = Teal700
                            )
                        }
                        Surface(color = MaterialTheme.colorScheme.surfaceVariant, shape = RoundedCornerShape(6.dp)) {
                            Text(
                                text = "Source: ${bp.sourceTextOrigin}",
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                    }

                    Text(
                        text = bp.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = {
                                viewModel.saveToDashboard { onNavigateToDashboard() }
                            },
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Teal700),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(imageVector = Icons.Default.Bookmark, contentDescription = "Save", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = saveStatus ?: "Save to Dashboard", fontSize = 11.sp)
                        }

                        OutlinedButton(
                            onClick = {
                                exportPdf(context, bp)
                            },
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(imageVector = Icons.Default.Download, contentDescription = "Export PDF", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = "Export PDF", fontSize = 11.sp)
                        }
                    }
                }
            }

            TabRow(
                selectedTabIndex = selectedTab,
                containerColor = MaterialTheme.colorScheme.surface,
                contentColor = Teal700
            ) {
                Tab(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    text = { Text("Summary", fontSize = 12.sp) }
                )
                Tab(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    text = { Text("Requirements", fontSize = 12.sp) }
                )
                Tab(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    text = { Text("Protocol", fontSize = 12.sp) }
                )
            }

            when (selectedTab) {
                0 -> {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text("1. Objective", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Teal700)
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(bp.objective, style = MaterialTheme.typography.bodyMedium)
                            }
                        }

                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text("2. Methodology", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Teal700)
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(bp.methodologySummary, style = MaterialTheme.typography.bodyMedium)
                            }
                        }

                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text("3. Key Outcomes", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Teal700)
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(bp.keyOutcomes, style = MaterialTheme.typography.bodyMedium)
                            }
                        }

                        if (bp.researchGaps.isNotEmpty()) {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text("4. Research Gaps", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Teal700)
                                    bp.researchGaps.forEach { gap ->
                                        Text("• $gap", style = MaterialTheme.typography.bodyMedium)
                                    }
                                }
                            }
                        }
                    }
                }
                1 -> {
                    RequirementsTab(
                        blueprint = bp,
                        onSelectMaterial = { mat -> selectedMaterial = mat }
                    )
                }
                2 -> {
                    ProtocolStepper(
                        steps = bp.executionSteps,
                        checklistState = checklistState,
                        onToggleStep = { stepKey -> viewModel.toggleChecklistStep(stepKey) }
                    )
                }
            }
        }

        ChemicalModal(
            material = selectedMaterial,
            onDismiss = { selectedMaterial = null }
        )
    }
}

private fun exportPdf(context: Context, bp: com.pharmaproject.hub.data.model.BlueprintData) {
    val pdfDocument = android.graphics.pdf.PdfDocument()
    val pageWidth = 595
    val pageHeight = 842
    val margin = 40
    val contentWidth = pageWidth - (margin * 2)

    val titlePaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(15, 118, 110)
        textSize = 18f
        isFakeBoldText = true
        isAntiAlias = true
    }

    val subtitlePaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(71, 85, 105)
        textSize = 11f
        isAntiAlias = true
    }

    val sectionPaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(15, 118, 110)
        textSize = 13f
        isFakeBoldText = true
        isAntiAlias = true
    }

    val bodyPaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(30, 41, 59)
        textSize = 10f
        isAntiAlias = true
    }

    val textPaint = android.text.TextPaint(bodyPaint)

    var pageNumber = 1
    var pageInfo = android.graphics.pdf.PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
    var page = pdfDocument.startPage(pageInfo)
    var canvas = page.canvas
    var y = margin.toFloat()

    fun checkPageBreak(requiredHeight: Float) {
        if (y + requiredHeight > pageHeight - margin) {
            pdfDocument.finishPage(page)
            pageNumber++
            pageInfo = android.graphics.pdf.PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create()
            page = pdfDocument.startPage(pageInfo)
            canvas = page.canvas
            y = margin.toFloat()
        }
    }

    fun drawWrappedText(text: String, paint: android.text.TextPaint, isBold: Boolean = false) {
        val oldStyle = paint.isFakeBoldText
        paint.isFakeBoldText = isBold
        val layout = android.text.StaticLayout.Builder.obtain(
            text, 0, text.length, paint, contentWidth
        ).build()

        checkPageBreak(layout.height.toFloat() + 4f)
        canvas.save()
        canvas.translate(margin.toFloat(), y)
        layout.draw(canvas)
        canvas.restore()
        y += layout.height + 6f
        paint.isFakeBoldText = oldStyle
    }

    // Main Header
    canvas.drawText("PHRAMELYX - Research Blueprint", margin.toFloat(), y + 16f, titlePaint)
    y += 28f
    canvas.drawText("DOI: ${bp.doi}", margin.toFloat(), y + 10f, subtitlePaint)
    y += 18f

    // Line Divider
    val linePaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(226, 232, 240)
        strokeWidth = 1f
    }
    canvas.drawLine(margin.toFloat(), y, (pageWidth - margin).toFloat(), y, linePaint)
    y += 14f

    // Title
    drawWrappedText(bp.title, textPaint, isBold = true)
    y += 6f

    // Safety Disclaimer
    val safetyPaint = android.text.TextPaint(textPaint).apply {
        color = android.graphics.Color.rgb(190, 18, 60)
    }
    drawWrappedText("Safety Disclaimer: ${bp.safetyDisclaimer}", safetyPaint)
    y += 10f

    // 1. Objective
    checkPageBreak(24f)
    canvas.drawText("1. Objective", margin.toFloat(), y + 12f, sectionPaint)
    y += 20f
    drawWrappedText(bp.objective, textPaint)
    y += 8f

    // 2. Methodology Summary
    checkPageBreak(24f)
    canvas.drawText("2. Methodology Summary", margin.toFloat(), y + 12f, sectionPaint)
    y += 20f
    drawWrappedText(bp.methodologySummary, textPaint)
    y += 8f

    // 3. Key Outcomes
    checkPageBreak(24f)
    canvas.drawText("3. Key Outcomes", margin.toFloat(), y + 12f, sectionPaint)
    y += 20f
    drawWrappedText(bp.keyOutcomes, textPaint)
    y += 8f

    // 4. Materials
    if (bp.materials.isNotEmpty()) {
        checkPageBreak(24f)
        canvas.drawText("4. Reagents & Materials", margin.toFloat(), y + 12f, sectionPaint)
        y += 20f
        bp.materials.forEach { m ->
            val matText = "• ${m.name} (${m.role}) ${m.quantityOrConcentration ?: ""} ${m.molecularFormula ?: ""}"
            drawWrappedText(matText, textPaint)
        }
        y += 8f
    }

    // 5. Execution Steps
    if (bp.executionSteps.isNotEmpty()) {
        checkPageBreak(24f)
        canvas.drawText("5. Protocol Execution Steps", margin.toFloat(), y + 12f, sectionPaint)
        y += 20f
        bp.executionSteps.forEach { step ->
            val stepHeader = "Step ${step.stepNumber}: [${step.phase}] ${step.title}"
            drawWrappedText(stepHeader, textPaint, isBold = true)
            drawWrappedText(step.description, textPaint)
            if (step.criticalParameters.isNotEmpty()) {
                val paramText = "  Critical Params: ${step.criticalParameters.joinToString("; ")}"
                drawWrappedText(paramText, textPaint)
            }
            y += 6f
        }
    }

    pdfDocument.finishPage(page)

    val safeDoi = bp.doi.replace("/", "_").replace(":", "_")
    val fileName = "Blueprint_$safeDoi.pdf"
    val file = java.io.File(context.cacheDir, fileName)

    try {
        java.io.FileOutputStream(file).use { out ->
            pdfDocument.writeTo(out)
        }
        pdfDocument.close()

        val uri = androidx.core.content.FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )

        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/pdf")
            flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK
        }

        val chooser = Intent.createChooser(intent, "Open Blueprint PDF")
        chooser.flags = Intent.FLAG_ACTIVITY_NEW_TASK
        context.startActivity(chooser)
    } catch (e: Exception) {
        e.printStackTrace()
        pdfDocument.close()
    }
}
