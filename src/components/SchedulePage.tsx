import React, { useMemo, useState } from 'react';
import { Bell, BellRing, Calendar, Clock, Play } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { ScheduleSlot } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

const DAYS: Array<'All' | ScheduleSlot['day']> = [
  'All',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const SchedulePage: React.FC = () => {
  const { schedule, uiLanguage, scheduleReminders, toggleScheduleReminder, navigate } = useApp();
  const [selectedDay, setSelectedDay] = useState<'All' | ScheduleSlot['day']>('All');

  const visibleSlots = useMemo(
    () => (selectedDay === 'All' ? schedule : schedule.filter((s) => s.day === selectedDay)),
    [schedule, selectedDay]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-white">
            Anime Release Calendar
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#9CA3AF]">
            Upcoming licensed simulcast air dates in IST with Hindi, English, and Japanese audio availability.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-[#9CA3AF]">
          <Calendar className="w-4 h-4 text-[#8B5CF6]" />
          Weekly Simulcast Schedule
        </span>
      </div>

      {/* Day Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 rail-scroll">
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedDay(day)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDay === day
                ? 'bg-[#8B5CF6] text-white'
                : 'bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Schedule List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleSlots.map((slot) => {
          const reminded = scheduleReminders.includes(slot.animeId);
          return (
            <div
              key={slot.id}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8"
            >
              <div
                onClick={() => navigate({ page: 'anime-detail', animeId: slot.animeId })}
                className="flex items-center gap-4 min-w-0 cursor-pointer group"
              >
                <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0">
                  <MediaImage src={slot.posterImage} alt={slot.animeTitle} />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-mono tabular-nums text-[#7C3AED] dark:text-[#A78BFA] flex items-center gap-1.5">
                    <span>{slot.day}</span>
                    <span aria-hidden="true">·</span>
                    <Clock className="w-3 h-3" />
                    <span>{slot.timeIST}</span>
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#8B5CF6]">
                    {uiLanguage === 'hi' ? slot.animeTitleHi : slot.animeTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                    Ep {slot.episodeNumber}: {slot.episodeTitle} · {slot.languages.join(', ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => toggleScheduleReminder(slot.animeId)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    reminded
                      ? 'bg-[#06B6D4]/20 text-[#0891B2] dark:text-[#67E8F9]'
                      : 'bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15'
                  }`}
                >
                  {reminded ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                  <span>{reminded ? 'Reminder On' : 'Notify Me'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'anime-detail', animeId: slot.animeId })}
                  aria-label={`Open ${slot.animeTitle}`}
                  className="p-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
