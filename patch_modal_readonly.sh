#!/bin/bash
# Disable inputs
sed -i 's/<input/<input disabled={isReadonly}/g' src/components/ReportEditModal.tsx
sed -i 's/<textarea/<textarea disabled={isReadonly}/g' src/components/ReportEditModal.tsx

# Replace Edit3 icon with Eye icon if isReadonly
sed -i 's/<Edit3 className="w-5 h-5 animate-pulse" \/>/{isReadonly ? <Eye className="w-5 h-5" \/> : <Edit3 className="w-5 h-5 animate-pulse" \/>}/g' src/components/ReportEditModal.tsx
sed -i 's/Edit \/ Revisi Laporan Capaian/{isReadonly ? "Detail Laporan Capaian" : "Edit \/ Revisi Laporan Capaian"}/g' src/components/ReportEditModal.tsx

# Hide submit buttons
sed -i 's/{.*Simpan Draf.*}/\{!isReadonly \&\& (&)\}/g' src/components/ReportEditModal.tsx
# Need a better way to hide the action buttons.
