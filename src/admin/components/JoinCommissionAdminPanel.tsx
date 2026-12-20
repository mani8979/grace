import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Layers,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CommissionCadreStepItem,
  CommissionEmployeeItem,
} from '../../../lib/websiteContentDefaults';
import { apiRequest } from '../adminApi';
import {
  AdminBadge,
  AdminFeedbackBanner,
  AdminSectionCard,
  adminBtnDangerCls,
  adminBtnPrimaryCls,
  adminBtnSecondaryCls,
  adminIconBtnCls,
  adminInputCls,
  adminLabelCls,
  adminSubCardCls,
} from './AdminUI';

interface JoinCommissionAdminPanelProps {
  commissionSubheading: string;
  commissionHeading: string;
  commissionSteps: CommissionCadreStepItem[];
  onHeadingsChange: (field: 'commissionSubheading' | 'commissionHeading', value: string) => void;
  onSettingsSynced: (rawSettings: unknown) => Promise<void> | void;
  onNotify?: (type: 'ok' | 'err', message: string) => void;
}

interface CommissionMutationResponse {
  settings?: unknown;
  commissionSteps?: CommissionCadreStepItem[];
  message?: string;
}

export function JoinCommissionAdminPanel({
  commissionSubheading,
  commissionHeading,
  commissionSteps,
  onHeadingsChange,
  onSettingsSynced,
  onNotify,
}: JoinCommissionAdminPanelProps) {
  const [localFeedback, setLocalFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // New cadre step form
  const [newStepSNo, setNewStepSNo] = useState('');
  const [newStepCadre, setNewStepCadre] = useState('');

  // Inline edit cadre step
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepSNo, setEditStepSNo] = useState('');
  const [editStepCadre, setEditStepCadre] = useState('');

  // Confirm delete step
  const [confirmDeleteStepId, setConfirmDeleteStepId] = useState<string | null>(null);

  // Expanded employee drawer per cadre step
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});

  // Inline new employee inputs keyed by stepId
  const [newEmpDrafts, setNewEmpDrafts] = useState<
    Record<string, { sNo: string; name: string }>
  >({});

  // Inline editing employee state
  const [editingEmp, setEditingEmp] = useState<{
    stepId: string;
    empId: string;
    sNo: string;
    name: string;
  } | null>(null);

  const reportOk = (text: string) => {
    setLocalFeedback({ type: 'ok', text });
    onNotify?.('ok', text);
  };

  const reportErr = (err: unknown, fallback: string) => {
    const text = err instanceof Error ? err.message : fallback;
    setLocalFeedback({ type: 'err', text });
    onNotify?.('err', text);
  };

  const syncFromResponse = async (res: CommissionMutationResponse, fallbackMsg: string) => {
    if (res.settings) {
      await onSettingsSynced(res.settings);
    }
    reportOk(res.message || fallbackMsg);
  };

  const toggleStepExpanded = (stepId: string) => {
    setExpandedStepIds((prev) => ({
      ...prev,
      [stepId]: !(prev[stepId] ?? true),
    }));
  };

  const handleSaveHeadings = async () => {
    setBusyKey('headings');
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        '/api/admin/join-commission/headings',
        {
          method: 'PUT',
          body: JSON.stringify({
            commissionSubheading,
            commissionHeading,
          }),
        }
      );
      await syncFromResponse(res, 'Commission Structure headings saved.');
    } catch (err) {
      reportErr(err, 'Unable to save Commission Structure headings.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    const cadre = newStepCadre.trim();
    if (!cadre) {
      setLocalFeedback({ type: 'err', text: 'Please enter a Cadre name before adding a step.' });
      return;
    }
    const sNo = newStepSNo.trim() || String(commissionSteps.length + 1);
    setBusyKey('add-step');
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse & { step?: CommissionCadreStepItem }>(
        '/api/admin/join-commission/steps',
        {
          method: 'POST',
          body: JSON.stringify({ sNo, cadre }),
        }
      );
      setNewStepSNo('');
      setNewStepCadre('');
      if (res.step?.id) {
        setExpandedStepIds((prev) => ({ ...prev, [res.step!.id]: true }));
      }
      await syncFromResponse(res, `Added cadre "${cadre}".`);
    } catch (err) {
      reportErr(err, 'Unable to add commission cadre step.');
    } finally {
      setBusyKey(null);
    }
  };

  const startEditStep = (step: CommissionCadreStepItem) => {
    setEditingStepId(step.id);
    setEditStepSNo(step.sNo);
    setEditStepCadre(step.cadre);
  };

  const handleSaveEditStep = async (stepId: string) => {
    const cadre = editStepCadre.trim();
    const sNo = editStepSNo.trim();
    if (!cadre || !sNo) {
      setLocalFeedback({ type: 'err', text: 'Both S.No and Cadre title are required.' });
      return;
    }
    setBusyKey(`edit-step-${stepId}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(stepId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ sNo, cadre }),
        }
      );
      setEditingStepId(null);
      await syncFromResponse(res, 'Commission cadre updated.');
    } catch (err) {
      reportErr(err, 'Unable to update commission cadre.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMoveStep = async (stepId: string, direction: 'up' | 'down') => {
    setBusyKey(`move-${stepId}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(stepId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ direction }),
        }
      );
      await syncFromResponse(res, 'Commission step order updated.');
    } catch (err) {
      reportErr(err, 'Unable to reorder commission step.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    setBusyKey(`delete-step-${stepId}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(stepId)}`,
        {
          method: 'DELETE',
        }
      );
      setConfirmDeleteStepId(null);
      await syncFromResponse(res, 'Commission cadre step deleted.');
    } catch (err) {
      reportErr(err, 'Unable to delete commission cadre step.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddEmployee = async (step: CommissionCadreStepItem) => {
    const draft = newEmpDrafts[step.id] || {
      sNo: String(step.employees.length + 1),
      name: '',
    };
    const name = draft.name.trim();
    const sNo = (draft.sNo || String(step.employees.length + 1)).trim();
    if (!name) {
      setLocalFeedback({
        type: 'err',
        text: `Please enter an employee name for ${step.cadre}.`,
      });
      return;
    }
    setBusyKey(`add-emp-${step.id}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(step.id)}/employees`,
        {
          method: 'POST',
          body: JSON.stringify({ sNo, name }),
        }
      );
      setNewEmpDrafts((prev) => ({
        ...prev,
        [step.id]: { sNo: '', name: '' },
      }));
      await syncFromResponse(res, `Employee added to ${step.cadre}.`);
    } catch (err) {
      reportErr(err, 'Unable to add employee.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveEditEmployee = async () => {
    if (!editingEmp) return;
    const name = editingEmp.name.trim();
    const sNo = editingEmp.sNo.trim();
    if (!name || !sNo) {
      setLocalFeedback({ type: 'err', text: 'Employee S.No and Name cannot be empty.' });
      return;
    }
    setBusyKey(`edit-emp-${editingEmp.empId}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(
          editingEmp.stepId
        )}/employees/${encodeURIComponent(editingEmp.empId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ sNo, name }),
        }
      );
      setEditingEmp(null);
      await syncFromResponse(res, 'Employee record updated.');
    } catch (err) {
      reportErr(err, 'Unable to update employee.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteEmployee = async (stepId: string, emp: CommissionEmployeeItem) => {
    setBusyKey(`del-emp-${emp.id}`);
    setLocalFeedback(null);
    try {
      const res = await apiRequest<CommissionMutationResponse>(
        `/api/admin/join-commission/steps/${encodeURIComponent(
          stepId
        )}/employees/${encodeURIComponent(emp.id)}`,
        {
          method: 'DELETE',
        }
      );
      if (editingEmp?.empId === emp.id) {
        setEditingEmp(null);
      }
      await syncFromResponse(res, `Removed "${emp.name}".`);
    } catch (err) {
      reportErr(err, 'Unable to delete employee.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AdminSectionCard
      title={`2. Commission Structure Cadres & Employee Directory (${commissionSteps.length})`}
      subtitle="Full live CRUD for Commission Structure stair-steps and per-cadre employee pop-up lists on /join."
      icon={Layers}
      bodyClassName="p-5 sm:p-6 space-y-5"
    >
      <AdminFeedbackBanner feedback={localFeedback} onDismiss={() => setLocalFeedback(null)} />

      {/* Headings editor */}
      <div className={`${adminSubCardCls} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-bold text-[#12345A]">Commission Structure Headings</p>
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={handleSaveHeadings}
            className={adminBtnSecondaryCls}
          >
            {busyKey === 'headings' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 text-[#1677C8]" />
            )}
            <span>Save Headings</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className={adminLabelCls}>Top Company Label</label>
            <input
              type="text"
              value={commissionSubheading}
              onChange={(e) => onHeadingsChange('commissionSubheading', e.target.value)}
              placeholder="GRACE SRK BUILDERS AND DEVELOPERS"
              className={adminInputCls}
            />
          </div>
          <div>
            <label className={adminLabelCls}>Main Structure Heading</label>
            <input
              type="text"
              value={commissionHeading}
              onChange={(e) => onHeadingsChange('commissionHeading', e.target.value)}
              placeholder="COMMISSION STRUCTURE"
              className={adminInputCls}
            />
          </div>
        </div>
      </div>

      {/* Add new cadre step */}
      <form
        onSubmit={handleAddStep}
        className="rounded-xl border border-dashed border-[#1677C8]/40 bg-[#F4F7FB]/65 p-4 space-y-3"
      >
        <p className="text-[12.5px] font-bold text-[#12345A]">Add New Cadre Step</p>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className={adminLabelCls}>S.No</label>
            <input
              type="text"
              value={newStepSNo}
              onChange={(e) => setNewStepSNo(e.target.value)}
              placeholder={String(commissionSteps.length + 1)}
              className={adminInputCls}
            />
          </div>
          <div className="sm:col-span-7">
            <label className={adminLabelCls}>Cadre Name</label>
            <input
              type="text"
              value={newStepCadre}
              onChange={(e) => setNewStepCadre(e.target.value)}
              placeholder="e.g. REGIONAL DIRECTOR (RD)"
              className={adminInputCls}
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={busyKey !== null}
              className={`${adminBtnPrimaryCls} w-full`}
            >
              {busyKey === 'add-step' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Add Cadre Step</span>
            </button>
          </div>
        </div>
      </form>

      {/* Cadre steps list */}
      {commissionSteps.length === 0 ? (
        <div className="rounded-xl border border-[#E4EAF1] bg-[#F9FBFD] p-6 text-center text-[13px] text-[#708198]">
          No Commission Structure steps are currently saved. Use the form above to add a cadre tier.
        </div>
      ) : (
        <div className="space-y-3.5">
          {commissionSteps.map((step, idx) => {
            const isEditing = editingStepId === step.id;
            const isConfirmDelete = confirmDeleteStepId === step.id;
            const isExpanded = expandedStepIds[step.id] ?? true;
            const draft = newEmpDrafts[step.id] || {
              sNo: String(step.employees.length + 1),
              name: '',
            };

            return (
              <div
                key={step.id}
                className="rounded-2xl border border-[#E4EAF1] bg-white overflow-hidden shadow-[0_6px_20px_-14px_rgba(11,37,69,0.16)]"
              >
                {/* Step header */}
                <div className="px-4 py-3.5 bg-[#F4F7FB]/80 border-b border-[#E4EAF1] flex flex-wrap items-center justify-between gap-3">
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={editStepSNo}
                        onChange={(e) => setEditStepSNo(e.target.value)}
                        aria-label="Step S.No"
                        className={`${adminInputCls} !w-20 font-bold`}
                      />
                      <input
                        type="text"
                        value={editStepCadre}
                        onChange={(e) => setEditStepCadre(e.target.value)}
                        aria-label="Cadre Name"
                        className={`${adminInputCls} flex-1 min-w-[200px] font-semibold`}
                      />
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleSaveEditStep(step.id)}
                        className={adminBtnPrimaryCls}
                      >
                        {busyKey === `edit-step-${step.id}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => setEditingStepId(null)}
                        className={adminBtnSecondaryCls}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg bg-[#12345A] px-2 text-[12px] font-bold text-white">
                          {step.sNo}
                        </span>
                        <span className="text-[14px] font-bold text-[#172B42] tracking-wide">
                          {step.cadre}
                        </span>
                        <AdminBadge variant={step.employees.length > 0 ? 'blue' : 'neutral'}>
                          <Users className="w-3 h-3" />
                          {step.employees.length}{' '}
                          {step.employees.length === 1 ? 'Employee' : 'Employees'}
                        </AdminBadge>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleStepExpanded(step.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8]/50 text-[12px] font-semibold text-[#12345A] cursor-pointer"
                        >
                          {isExpanded ? 'Hide Roster' : 'Manage Employees'}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null || idx === 0}
                          onClick={() => handleMoveStep(step.id, 'up')}
                          title="Move Step Up"
                          className={adminIconBtnCls}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null || idx === commissionSteps.length - 1}
                          onClick={() => handleMoveStep(step.id, 'down')}
                          title="Move Step Down"
                          className={adminIconBtnCls}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => startEditStep(step)}
                          title="Edit Cadre Step"
                          className={`${adminIconBtnCls} text-[#1677C8]`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {isConfirmDelete ? (
                          <div className="flex items-center gap-1.5 pl-1">
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => handleDeleteStep(step.id)}
                              className={`${adminBtnDangerCls} !px-2.5 !py-1.5 !text-[12px]`}
                            >
                              {busyKey === `delete-step-${step.id}` ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => setConfirmDeleteStepId(null)}
                              className="px-2 py-1.5 rounded-lg border border-[#E4EAF1] bg-white text-[12px] text-[#708198] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => setConfirmDeleteStepId(step.id)}
                            title="Delete Cadre Step"
                            className={`${adminIconBtnCls} text-[#DC4C4C]`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Employee directory inside step */}
                {isExpanded && (
                  <div className="p-4 space-y-3 bg-white">
                    {step.employees.length === 0 ? (
                      <p className="text-[12.5px] text-[#708198] italic">
                        No employees added under {step.cadre} yet. Add employee S.No and name
                        below so users see them in the info pop-up.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[#E4EAF1]">
                        <table className="w-full text-left border-collapse text-[13px]">
                          <thead>
                            <tr className="bg-[#F4F7FB] border-b border-[#E4EAF1] text-[11px] font-bold uppercase tracking-wider text-[#708198]">
                              <th className="py-2 px-3 w-24">S.No</th>
                              <th className="py-2 px-3">Employee Name</th>
                              <th className="py-2 px-3 w-36 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E4EAF1]">
                            {step.employees.map((emp) => {
                              const isEditingThisEmp =
                                editingEmp?.stepId === step.id && editingEmp?.empId === emp.id;

                              return (
                                <tr key={emp.id} className="hover:bg-[#F9FBFD]">
                                  <td className="py-2 px-3 font-semibold text-[#12345A]">
                                    {isEditingThisEmp ? (
                                      <input
                                        type="text"
                                        value={editingEmp.sNo}
                                        onChange={(e) =>
                                          setEditingEmp({ ...editingEmp, sNo: e.target.value })
                                        }
                                        className={`${adminInputCls} !py-1.5 !px-2`}
                                      />
                                    ) : (
                                      emp.sNo
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-[#172B42] font-medium">
                                    {isEditingThisEmp ? (
                                      <input
                                        type="text"
                                        value={editingEmp.name}
                                        onChange={(e) =>
                                          setEditingEmp({ ...editingEmp, name: e.target.value })
                                        }
                                        className={`${adminInputCls} !py-1.5 !px-2`}
                                      />
                                    ) : (
                                      emp.name
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      {isEditingThisEmp ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={busyKey !== null}
                                            onClick={handleSaveEditEmployee}
                                            title="Save Employee"
                                            className={`${adminIconBtnCls} text-[#16A36A]`}
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={busyKey !== null}
                                            onClick={() => setEditingEmp(null)}
                                            title="Cancel"
                                            className={adminIconBtnCls}
                                          >
                                            <X className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            disabled={busyKey !== null}
                                            onClick={() =>
                                              setEditingEmp({
                                                stepId: step.id,
                                                empId: emp.id,
                                                sNo: emp.sNo,
                                                name: emp.name,
                                              })
                                            }
                                            title="Edit Employee"
                                            className={`${adminIconBtnCls} text-[#1677C8]`}
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={busyKey !== null}
                                            onClick={() => handleDeleteEmployee(step.id, emp)}
                                            title="Remove Employee"
                                            className={`${adminIconBtnCls} text-[#DC4C4C]`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Add Employee Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center pt-1">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={draft.sNo}
                          onChange={(e) =>
                            setNewEmpDrafts((prev) => ({
                              ...prev,
                              [step.id]: { ...draft, sNo: e.target.value },
                            }))
                          }
                          placeholder={String(step.employees.length + 1)}
                          aria-label={`Employee S.No for ${step.cadre}`}
                          className={`${adminInputCls} !py-2`}
                        />
                      </div>
                      <div className="sm:col-span-7">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setNewEmpDrafts((prev) => ({
                              ...prev,
                              [step.id]: { ...draft, name: e.target.value },
                            }))
                          }
                          placeholder={`Add employee name under ${step.cadre}...`}
                          aria-label={`Employee name for ${step.cadre}`}
                          className={`${adminInputCls} !py-2`}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => handleAddEmployee(step)}
                          className={`${adminBtnSecondaryCls} w-full !py-2`}
                        >
                          {busyKey === `add-emp-${step.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserPlus className="w-3.5 h-3.5 text-[#1677C8]" />
                          )}
                          <span>Add Employee</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AdminSectionCard>
  );
}
