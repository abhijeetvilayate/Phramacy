package com.pharmaproject.hub.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pharmaproject.hub.ui.theme.Amber50
import com.pharmaproject.hub.ui.theme.Amber800

@Composable
fun SafetyBanner(
    modifier: Modifier = Modifier,
    disclaimer: String? = null
) {
    val defaultDisclaimer = "AI Blueprint Extraction Notice: This platform synthesizes research methodology into structured lab protocols. Always verify chemical GHS hazard sheets, local IAEC/CPCSEA ethics approvals, and institutional biosafety policies before lab execution."
    val textToDisplay = disclaimer ?: defaultDisclaimer

    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Amber50)
            .border(1.dp, Amber800.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
            .padding(14.dp)
    ) {
        Row(
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Default.Warning,
                contentDescription = "Safety Warning",
                tint = Amber800,
                modifier = Modifier.size(20.dp)
            )
            Column {
                Text(
                    text = "Regulatory & Chemical Safety Warning",
                    style = MaterialTheme.typography.titleSmall,
                    color = Amber800,
                    fontSize = 13.sp
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = textToDisplay,
                    style = MaterialTheme.typography.bodySmall,
                    color = Amber800.copy(alpha = 0.9f),
                    fontSize = 12.sp,
                    lineHeight = 16.sp
                )
            }
        }
    }
}
