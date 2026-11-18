import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import LegalPrivacyPage from "./pages/LegalPrivacyPage";
import LegalTermsPage from "./pages/LegalTermsPage";
import HomePage from "./pages/HomePage";
import SandTestingPage from "./pages/SandTestingPage";
import MoldingReportPage from "./pages/MoldingReportPage";
import HeatReportPage from "./pages/HeatReportPage";
import CalibrationPlanPage from "./pages/CalibrationPlanPage";
import GiHistoryCardPage from "./pages/GiHistoryCardPage";
import PatternVerificationPlanPage from "./pages/PatternVerificationPlanPage";
import PatternVerificationReportPage from "./pages/PatternVerificationReportPage";
import PreDispatchInspectionPage from "./pages/PreDispatchInspectionPage";
import DailyRejectionReportPage from "./pages/DailyRejectionReportPage";
import RejectionAnalysisReportPage from "./pages/RejectionAnalysisReportPage";
import PrimingViscosityReportPage from "./pages/PrimingViscosityReportPage";
import CoreIncomingInspectionPage from "./pages/CoreIncomingInspectionPage";
import HardnessReportPage from "./pages/HardnessReportPage";
import FinalInspectionReportPage from "./pages/FinalInspectionReportPage";
import ReworkRepairPage from "./pages/ReworkRepairPage";
import CastingLayoutPlanPage from "./pages/CastingLayoutPlanPage";
import CastingLayoutInspectionPage from "./pages/CastingLayoutInspectionPage";
import ProcessAuditPlanPage from "./pages/ProcessAuditPlanPage";
import ProcessAuditReportPage from "./pages/ProcessAuditReportPage";
import ProductAuditPlanPage from "./pages/ProductAuditPlanPage";
import ProductAuditReportPage from "./pages/ProductAuditReportPage";
import ExternalLabTestingPlanPage from "./pages/ExternalLabTestingPlanPage";
import QualityUploadRegisterPage from "./pages/QualityUploadRegisterPage";
import AnnualAuditPlanPage from "./pages/AnnualAuditPlanPage";
import AuditSchedulePage from "./pages/AuditSchedulePage";
import IncomingNcRegisterPage from "./pages/IncomingNcRegisterPage";
import CustomerComplaintRegisterPage from "./pages/CustomerComplaintRegisterPage";
import ProcessValidationReportPage from "./pages/ProcessValidationReportPage";
import DocumentIssueControlPage from "./pages/DocumentIssueControlPage";
import CompanyLevelDataPage from "./pages/CompanyLevelDataPage";
import HousekeepingChecksheetPage from "./pages/HousekeepingChecksheetPage";
import CapaReportPage from "./pages/CapaReportPage";
import CiProjectKaizenPage from "./pages/CiProjectKaizenPage";
import AmendmentRegisterPage from "./pages/AmendmentRegisterPage";
import StandardIssueControlPage from "./pages/StandardIssueControlPage";
import MomGeneralPage from "./pages/MomGeneralPage";
import TrainingNeedIdentificationPage from "./pages/TrainingNeedIdentificationPage";
import TrainingPlanPage from "./pages/TrainingPlanPage";
import SkillMatrixPage from "./pages/SkillMatrixPage";
import TrainingRecordPage from "./pages/TrainingRecordPage";
import EmployeeTrainingRecordPage from "./pages/EmployeeTrainingRecordPage";
import TeamPage from "./pages/TeamPage";
import SandMixerSetupPage from "./pages/SandMixerSetupPage";
import FurnaceLiningPage from "./pages/FurnaceLiningPage";
import SgLadleLiningPage from "./pages/SgLadleLiningPage";
import PatternCheckPage from "./pages/PatternCheckPage";
import MouldingPinBushPage from "./pages/MouldingPinBushPage";
import PatternHistoryPage from "./pages/PatternHistoryPage";
import PatternLifePage from "./pages/PatternLifePage";
import DailyProductionPlanPage from "./pages/DailyProductionPlanPage";
import MouldingSetupProdPage from "./pages/MouldingSetupProdPage";
import SgIronTreatmentPage from "./pages/SgIronTreatmentPage";
import DailyWorkManagementPage from "./pages/DailyWorkManagementPage";
import AbnormalSituationPage from "./pages/AbnormalSituationPage";
import ScrapNotePage from "./pages/ScrapNotePage";
import MaterialIssueSlipPage from "./pages/MaterialIssueSlipPage";
import DailyStockStatusPage from "./pages/DailyStockStatusPage";
import MinMaxStockPage from "./pages/MinMaxStockPage";
import ShelfLifePage from "./pages/ShelfLifePage";
import QuarantineAreaPage from "./pages/QuarantineAreaPage";
import SupplierMonitoringPage from "./pages/SupplierMonitoringPage";
import ReevaluationPlanPage from "./pages/ReevaluationPlanPage";
import ApprovedSubcontractorsPage from "./pages/ApprovedSubcontractorsPage";
import ApprovedSuppliersPage from "./pages/ApprovedSuppliersPage";
import ProductRealisationPage from "./pages/ProductRealisationPage";
import EnquiryContractReviewPage from "./pages/EnquiryContractReviewPage";
import CustomerSatisfactionSurveyPage from "./pages/CustomerSatisfactionSurveyPage";
import NewEnquiryRegisterPage from "./pages/NewEnquiryRegisterPage";
import RiskAssessmentPage from "./pages/RiskAssessmentPage";
import ToolingListPage from "./pages/ToolingListPage";
import ApqpReviewPage from "./pages/ApqpReviewPage";
import ProcessChangeNotePage from "./pages/ProcessChangeNotePage";
import EngineeringChangeNotePage from "./pages/EngineeringChangeNotePage";
import MachineBreakdownSummaryPage from "./pages/MachineBreakdownSummaryPage";
import PreventiveMaintenanceSchedulePage from "./pages/PreventiveMaintenanceSchedulePage";
import MachineHistoryCardPage from "./pages/MachineHistoryCardPage";
import PreventiveWorkInstructionPage from "./pages/PreventiveWorkInstructionPage";
import PartMasterPage from "./pages/PartMasterPage";
import MasterListPage from "./pages/MasterListPage";
import InwardRegisterPage from "./pages/InwardRegisterPage";
import StoreDispatchPage from "./pages/StoreDispatchPage";
import PartStorePage from "./pages/PartStorePage";
import AdminRoute from "./components/AdminRoute";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/privacy" element={<LegalPrivacyPage />} />
          <Route path="/terms" element={<LegalTermsPage />} />
          <Route path="/" element={<HomePage />} />
          <Route path="/production/sand-testing" element={<SandTestingPage />} />
          <Route path="/production/heat-report" element={<HeatReportPage />} />
          <Route path="/quality/calibration-plan" element={<CalibrationPlanPage />} />
          <Route path="/quality/gi-history-card" element={<GiHistoryCardPage />} />
          <Route
            path="/quality/pattern-verification-plan"
            element={<PatternVerificationPlanPage />}
          />
          <Route
            path="/quality/pattern-verification-report"
            element={<PatternVerificationReportPage />}
          />
          <Route
            path="/quality/pre-dispatch-inspection"
            element={<PreDispatchInspectionPage />}
          />
          <Route
            path="/quality/daily-rejection-report"
            element={<DailyRejectionReportPage />}
          />
          <Route
            path="/quality/rejection-analysis-report"
            element={<RejectionAnalysisReportPage />}
          />
          <Route
            path="/quality/priming-viscosity-report"
            element={<PrimingViscosityReportPage />}
          />
          <Route
            path="/quality/core-incoming-inspection"
            element={<CoreIncomingInspectionPage />}
          />
          <Route path="/quality/hardness-report" element={<HardnessReportPage />} />
          <Route
            path="/quality/final-inspection-report"
            element={<FinalInspectionReportPage />}
          />
          <Route path="/quality/rework-repair" element={<ReworkRepairPage />} />
          <Route
            path="/quality/casting-layout-plan"
            element={<CastingLayoutPlanPage />}
          />
          <Route
            path="/quality/casting-layout-inspection"
            element={<CastingLayoutInspectionPage />}
          />
          <Route
            path="/quality/process-audit-plan"
            element={<ProcessAuditPlanPage />}
          />
          <Route
            path="/quality/process-audit-report"
            element={<ProcessAuditReportPage />}
          />
          <Route
            path="/quality/product-audit-plan"
            element={<ProductAuditPlanPage />}
          />
          <Route
            path="/quality/product-audit-report"
            element={<ProductAuditReportPage />}
          />
          <Route
            path="/quality/external-lab-testing-plan"
            element={<ExternalLabTestingPlanPage />}
          />
          <Route
            path="/quality/process-card"
            element={<QualityUploadRegisterPage registerKey="process_card" />}
          />
          <Route
            path="/quality/test-certificate"
            element={<QualityUploadRegisterPage registerKey="test_certificate" />}
          />
          <Route path="/iqa/annual-audit-plan" element={<AnnualAuditPlanPage />} />
          <Route path="/iqa/audit-schedule" element={<AuditSchedulePage />} />
          <Route
            path="/iqa/audit-nonconformance"
            element={
              <QualityUploadRegisterPage
                registerKey="audit_nonconformance"
                categoryId="iqa-qa"
                subtitle="Internal Quality Audit"
              />
            }
          />
          <Route
            path="/iqa/audit-observation"
            element={
              <QualityUploadRegisterPage
                registerKey="audit_observation"
                categoryId="iqa-qa"
                subtitle="Internal Quality Audit"
              />
            }
          />
          <Route
            path="/quality/statistical-process-control"
            element={
              <QualityUploadRegisterPage registerKey="statistical_process_control" />
            }
          />
          <Route
            path="/quality/microstructure-report"
            element={<QualityUploadRegisterPage registerKey="microstructure" />}
          />
          <Route
            path="/quality/tensile-report-external"
            element={<QualityUploadRegisterPage registerKey="tensile_external" />}
          />
          <Route
            path="/quality/incoming-nc-register"
            element={<IncomingNcRegisterPage />}
          />
          <Route
            path="/quality/customer-complaint-register"
            element={<CustomerComplaintRegisterPage />}
          />
          <Route
            path="/quality/process-validation-report"
            element={<ProcessValidationReportPage />}
          />
          <Route
            path="/mr/document-issue-control"
            element={<DocumentIssueControlPage />}
          />
          <Route
            path="/mr/company-level-data"
            element={<CompanyLevelDataPage />}
          />
          <Route
            path="/mr/housekeeping-checksheet"
            element={<HousekeepingChecksheetPage />}
          />
          <Route path="/mr/capa-report" element={<CapaReportPage />} />
          <Route path="/mr/ci-project-kaizen" element={<CiProjectKaizenPage />} />
          <Route path="/mr/amendment-register" element={<AmendmentRegisterPage />} />
          <Route
            path="/mr/standard-issue-control"
            element={<StandardIssueControlPage />}
          />
          <Route path="/mr/minutes-meeting-general" element={<MomGeneralPage />} />
          <Route
            path="/hr/training-need-identification"
            element={
              <AdminRoute>
                <TrainingNeedIdentificationPage />
              </AdminRoute>
            }
          />
          <Route
            path="/hr/training-plan"
            element={
              <AdminRoute>
                <TrainingPlanPage />
              </AdminRoute>
            }
          />
          <Route
            path="/hr/skill-matrix"
            element={
              <AdminRoute>
                <SkillMatrixPage />
              </AdminRoute>
            }
          />
          <Route
            path="/hr/training-record"
            element={
              <AdminRoute>
                <TrainingRecordPage />
              </AdminRoute>
            }
          />
          <Route
            path="/hr/employee-training-record"
            element={
              <AdminRoute>
                <EmployeeTrainingRecordPage />
              </AdminRoute>
            }
          />
          <Route
            path="/hr/team"
            element={
              <AdminRoute>
                <TeamPage />
              </AdminRoute>
            }
          />
          <Route path="/production/molding-report" element={<MoldingReportPage />} />
          <Route path="/production/sand-mixer-setup" element={<SandMixerSetupPage />} />
          <Route path="/production/furnace-lining" element={<FurnaceLiningPage />} />
          <Route path="/production/sg-ladle-lining" element={<SgLadleLiningPage />} />
          <Route path="/production/pattern-check" element={<PatternCheckPage />} />
          <Route path="/production/moulding-pin-bush" element={<MouldingPinBushPage />} />
          <Route path="/production/pattern-history" element={<PatternHistoryPage />} />
          <Route path="/production/pattern-life" element={<PatternLifePage />} />
          <Route path="/production/daily-plan" element={<DailyProductionPlanPage />} />
          <Route path="/production/moulding-setup-prod" element={<MouldingSetupProdPage />} />
          <Route path="/production/sg-iron-treatment" element={<SgIronTreatmentPage />} />
          <Route
            path="/production/daily-work-management"
            element={<DailyWorkManagementPage />}
          />
          <Route
            path="/production/abnormal-situation"
            element={<AbnormalSituationPage />}
          />
          <Route path="/production/scrap-note" element={<ScrapNotePage />} />
          <Route
            path="/store/material-issue-slip"
            element={<MaterialIssueSlipPage />}
          />
          <Route
            path="/store/daily-stock-status"
            element={<DailyStockStatusPage />}
          />
          <Route path="/store/min-max-stock" element={<MinMaxStockPage />} />
          <Route path="/store/shelf-life" element={<ShelfLifePage />} />
          <Route path="/store/quarantine-area" element={<QuarantineAreaPage />} />
          <Route path="/store/inward-register" element={<InwardRegisterPage />} />
          <Route path="/store/dispatch" element={<StoreDispatchPage />} />
          <Route path="/store/part-store" element={<PartStorePage />} />
          <Route
            path="/purchase/purchase-order"
            element={
              <AdminRoute>
                <QualityUploadRegisterPage
                  registerKey="purchase_order"
                  categoryId="purchase"
                  subtitle="Purchase"
                />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/subcontractor-assessment"
            element={
              <AdminRoute>
                <QualityUploadRegisterPage
                  registerKey="subcontractor_assessment"
                  categoryId="purchase"
                  subtitle="Purchase"
                />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/supplier-trader-assessment"
            element={
              <AdminRoute>
                <QualityUploadRegisterPage
                  registerKey="supplier_trader_assessment"
                  categoryId="purchase"
                  subtitle="Purchase"
                />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/supplier-monitoring"
            element={
              <AdminRoute>
                <SupplierMonitoringPage />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/approved-suppliers"
            element={
              <AdminRoute>
                <ApprovedSuppliersPage />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/approved-subcontractors"
            element={
              <AdminRoute>
                <ApprovedSubcontractorsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/purchase/reevaluation-plan"
            element={
              <AdminRoute>
                <ReevaluationPlanPage />
              </AdminRoute>
            }
          />
          <Route
            path="/marketing/product-realisation"
            element={<ProductRealisationPage />}
          />
          <Route
            path="/marketing/enquiry-contract"
            element={<EnquiryContractReviewPage />}
          />
          <Route
            path="/marketing/customer-survey"
            element={<CustomerSatisfactionSurveyPage />}
          />
          <Route
            path="/marketing/new-enquiry-register"
            element={<NewEnquiryRegisterPage />}
          />
          <Route
            path="/marketing/risk-assessment"
            element={<RiskAssessmentPage />}
          />
          <Route path="/marketing/tooling-list" element={<ToolingListPage />} />
          <Route path="/marketing/apqp-review" element={<ApqpReviewPage />} />
          <Route path="/marketing/process-change-note" element={<ProcessChangeNotePage />} />
          <Route path="/marketing/engineering-change-note" element={<EngineeringChangeNotePage />} />
          <Route
            path="/maintenance/machine-breakdown-summary"
            element={<MachineBreakdownSummaryPage />}
          />
          <Route
            path="/maintenance/preventive-schedule"
            element={<PreventiveMaintenanceSchedulePage />}
          />
          <Route
            path="/maintenance/machine-history"
            element={<MachineHistoryCardPage />}
          />
          <Route
            path="/maintenance/preventive-work-instruction"
            element={<PreventiveWorkInstructionPage />}
          />
          <Route path="/production/part-master" element={<PartMasterPage />} />
          <Route path="/master-list/:listKey" element={<MasterListPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
