#!/bin/bash
sed -i 's/interface ReportEditModalProps {/interface ReportEditModalProps {\n  isReadonly?: boolean;/g' src/components/ReportEditModal.tsx
sed -i 's/export default function ReportEditModal({ report, onClose, onSuccess }: ReportEditModalProps) {/export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {/g' src/components/ReportEditModal.tsx
