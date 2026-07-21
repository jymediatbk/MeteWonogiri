#!/bin/bash
sed -i 's/        const currentReports = loadReports();\n        const reportToDelete = currentReports.find((r) => r.id === id);/        const currentReports = reports;\n        const reportToDelete = currentReports.find((r) => r.id === id);/g' src/App.tsx
