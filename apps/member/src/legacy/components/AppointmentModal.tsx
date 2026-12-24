import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { APPOINTMENT_CATEGORY_LABELS, APPOINTMENT_LEAD_OPTIONS } from '../../data/careCatalog';
import {
  BLUEPRINT_LIMITS,
  type AppointmentCategory,
  type AppointmentReminderLead,
  type BeautyAppointment,
} from '../../types/beauty';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/en';

interface AppointmentModalProps {
  initialDateKey: string;
  initialTitle?: string;
  initialCategory?: AppointmentCategory;
  defaultLeadMinutes?: AppointmentReminderLead;
  onClose: () => void;
  onSave: (
    draft: Omit<BeautyAppointment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  atPlanLimit: boolean;
  onGoToMembership: () => void;
}

export function AppointmentModal({
  initialDateKey,
  initialTitle = '',
  initialCategory = 'skincare',
  defaultLeadMinutes = 60,
  onClose,
  onSave,
  atPlanLimit,
  onGoToMembership,
}: AppointmentModalProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState(initialTitle);
  const [category, setCategory] = useState<AppointmentCategory>(initialCategory);
  const [dateKey, setDateKey] = useState(initialDateKey);
  const [time, setTime] = useState('11:00');
  const [provider, setProvider] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('95');
  const [notes, setNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutesBefore, setReminderMinutesBefore] =
    useState<AppointmentReminderLead>(defaultLeadMinutes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Please enter an appointment title.');
      return;
    }
    const parsedPrice = Number(price) || 0;
    if (parsedPrice < 0 || parsedPrice > 10000) {
      setError('Price must be between $0 and $10,000.');
      return;
    }
    if (!BLUEPRINT_LIMITS.DATE_KEY_PATTERN.test(dateKey)) {
      setError('Please select a valid date.');
      return;
    }
    if (!BLUEPRINT_LIMITS.TIME_PATTERN.test(time)) {
      setError('Please select a valid time.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        title: trimmedTitle.slice(0, BLUEPRINT_LIMITS.APPT_TITLE_MAX),
        category,
        dateKey,
        time,
        provider: provider.trim().slice(0, BLUEPRINT_LIMITS.PROVIDER_MAX),
        location: location.trim().slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
        price: parsedPrice,
        status: 'scheduled',
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.APPT_NOTES_MAX),
        reminderEnabled,
        reminderMinutesBefore,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save appointment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2C2225]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-modal-title"
    >
      <div className="bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl max-w-lg w-full p-6 sm:p-8 space-y-5 max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE4DD] pb-4">
          <div>
            <h2
              id="appointment-modal-title"
              className="font-serif text-2xl font-semibold text-[#2C2225]"
            >
              {t('appt.modalTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B585E] mt-0.5">{t('appt.modalSub')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('bill.cancel')}
            className="p-2 text-[#8A767B] hover:text-[#2C2225] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {atPlanLimit ? (
          <div className="space-y-4 py-2">
            <div className="p-4 bg-[#F6EFE9] border border-[#E8DCD6] rounded-lg space-y-2">
              <p className="text-sm font-semibold text-[#2C2225]">{t('appt.limitTitle')}</p>
              <p className="text-sm text-[#5C4B50] leading-relaxed">{t('appt.limitDesc')}</p>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
              >
                {t('bill.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToMembership();
                }}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer min-h-[44px]"
              >
                {t('appt.viewPlans')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="text-xs text-[#9C2F3E] bg-[#FDF1F2] border border-[#EBC7CC] rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div>
              <label
                htmlFor="appt-title"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('appt.serviceLabel')}
              </label>
              <input
                id="appt-title"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.APPT_TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('appt.servicePh')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="appt-category"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.categoryLabel')}
                </label>
                <select
                  id="appt-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AppointmentCategory)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] rounded-lg bg-[#FFFEFD] text-[#2C2225] focus:outline-none focus:border-[#7C3A4E]"
                >
                  {Object.keys(APPOINTMENT_CATEGORY_LABELS).map((val) => (
                    <option key={val} value={val}>
                      {t(`apptCat.${val}` as TranslationKey)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="appt-price"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.priceLabel')}
                </label>
                <input
                  id="appt-price"
                  type="number"
                  min={0}
                  max={10000}
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="appt-date"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.dateLabel')}
                </label>
                <input
                  id="appt-date"
                  type="date"
                  required
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                />
              </div>
              <div>
                <label
                  htmlFor="appt-time"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.timeLabel')}
                </label>
                <input
                  id="appt-time"
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="appt-provider"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.providerLabel')}
                </label>
                <input
                  id="appt-provider"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.PROVIDER_MAX}
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder={t('appt.providerPh')}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                />
              </div>
              <div>
                <label
                  htmlFor="appt-location"
                  className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
                >
                  {t('appt.locationLabel')}
                </label>
                <input
                  id="appt-location"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t('appt.locationPh')}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="appt-notes"
                className="block text-xs font-semibold text-[#5C4B50] mb-1.5"
              >
                {t('appt.notesLabel')}
              </label>
              <textarea
                id="appt-notes"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.APPT_NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('appt.notesPh')}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
              />
            </div>

            <div className="p-3.5 bg-[#F9F4F0] border border-[#E8DCD6] rounded-lg space-y-2.5">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5C4B50] cursor-pointer">
                <span>{t('appt.remindToggle')}</span>
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#7C3A4E] rounded"
                />
              </label>
              {reminderEnabled && (
                <div>
                  <label htmlFor="appt-rem-lead" className="block text-xs text-[#6B585E] mb-1">
                    {t('appt.remindTiming')}
                  </label>
                  <select
                    id="appt-rem-lead"
                    value={reminderMinutesBefore}
                    onChange={(e) =>
                      setReminderMinutesBefore(Number(e.target.value) as AppointmentReminderLead)
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-[#D9C7BE] bg-[#FFFEFD] text-[#2C2225] rounded-lg focus:outline-none focus:border-[#7C3A4E]"
                  >
                    {APPOINTMENT_LEAD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(`lead.${opt.value}` as TranslationKey)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EFE4DD]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-[#6B585E] hover:text-[#2C2225] cursor-pointer min-h-[44px]"
              >
                {t('bill.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] disabled:opacity-50 transition-colors cursor-pointer min-h-[44px]"
              >
                {saving ? t('appt.savingBtn') : t('appt.saveBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
