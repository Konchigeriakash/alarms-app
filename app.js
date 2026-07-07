// Recurring Alarms App
// Manages alarms with flexible recurring intervals

// State
let alarms = [];
let currentAlarmId = null;
let checkInterval = null;

// DOM Elements
const alarmForm = document.getElementById('alarmForm');
const alarmTitleInput = document.getElementById('alarmTitle');
const alarmTimeInput = document.getElementById('alarmTime');
const intervalTypeSelect = document.getElementById('intervalType');
const intervalValueInput = document.getElementById('intervalValue');
const intervalValueGroup = document.getElementById('intervalValueGroup');
const customDaysGroup = document.getElementById('customDaysGroup');
const alarmsList = document.getElementById('alarmsList');
const notificationModal = document.getElementById('notificationModal');
const notificationTitle = document.getElementById('notificationTitle');
const notificationNext = document.getElementById('notificationNext');
const snoozeBtn = document.getElementById('snoozeBtn');
const dismissBtn = document.getElementById('dismissBtn');

// Initialize
function init() {
    loadAlarms();
    renderAlarms();
    setupEventListeners();
    startAlarmChecker();
    setDefaultAlarmTime();
    requestNotificationPermission();
}

// Set default alarm time to next reasonable time
function setDefaultAlarmTime() {
    const now = new Date();
    now.setMinutes(0, 0, 0);
    now.setHours(now.getHours() + 1);
    alarmTimeInput.value = toLocalISOString(now);
}

function toLocalISOString(date) {
    const offset = date.getTimezoneOffset();
    const local = new Date(date.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
}

// Request notification permission
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// Setup event listeners
function setupEventListeners() {
    alarmForm.addEventListener('submit', handleCreateAlarm);
    intervalTypeSelect.addEventListener('change', handleIntervalTypeChange);
    snoozeBtn.addEventListener('click', handleSnooze);
    dismissBtn.addEventListener('click', handleDismiss);
}

// Handle interval type change
function handleIntervalTypeChange() {
    const type = intervalTypeSelect.value;
    const isCustom = type === 'custom';
    const isFixed = type === 'weekdays' || type === 'weekends';

    intervalValueGroup.style.display = isFixed ? 'none' : 'block';
    customDaysGroup.style.display = isCustom ? 'block' : 'none';

    if (type === 'weeks') {
        intervalValueInput.value = 1;
    } else if (type === 'days') {
        intervalValueInput.value = 14;
    }
}

// Handle create alarm
function handleCreateAlarm(e) {
    e.preventDefault();

    const title = alarmTitleInput.value.trim();
    const startTime = new Date(alarmTimeInput.value);
    const intervalType = intervalTypeSelect.value;
    const intervalValue = parseInt(intervalValueInput.value) || 1;

    const customDays = Array.from(document.querySelectorAll('input[name="customDay"]:checked'))
        .map(cb => parseInt(cb.value));

    const alarm = {
        id: Date.now().toString(),
        title,
        startTime: startTime.toISOString(),
        interval: {
            type: intervalType,
            value: intervalType === 'weekdays' || intervalType === 'weekends' ? 1 : intervalValue,
            customDays: intervalType === 'custom' ? customDays : null
        },
        enabled: true,
        createdAt: new Date().toISOString(),
        lastTriggered: null,
        nextTrigger: calculateNextTrigger(startTime, intervalType, intervalValue, customDays).toISOString()
    };

    alarms.push(alarm);
    saveAlarms();
    renderAlarms();
    alarmForm.reset();
    handleIntervalTypeChange();
    setDefaultAlarmTime();
}

// Calculate next trigger time
function calculateNextTrigger(fromDate, type, value, customDays) {
    const date = new Date(fromDate);
    const now = new Date();

    // If the date is in the past, find the next valid occurrence
    while (date <= now) {
        date = getNextOccurrence(date, type, value, customDays);
    }

    return date;
}

function getNextOccurrence(fromDate, type, value, customDays) {
    const date = new Date(fromDate);

    switch (type) {
        case 'days':
            date.setDate(date.getDate() + value);
            break;
        case 'weeks':
            date.setDate(date.getDate() + (value * 7));
            break;
        case 'weekdays':
            // Next weekday
            do {
                date.setDate(date.getDate() + 1);
            } while (date.getDay() === 0 || date.getDay() === 6);
            break;
        case 'weekends':
            // Next weekend day
            do {
                date.setDate(date.getDate() + 1);
            } while (date.getDay() !== 0 && date.getDay() !== 6);
            break;
        case 'custom':
            if (customDays && customDays.length > 0) {
                let currentDay = date.getDay();
                let found = false;
                // Find next custom day
                for (let i = 1; i <= 7; i++) {
                    const checkDay = (currentDay + i) % 7;
                    if (customDays.includes(checkDay)) {
                        date.setDate(date.getDate() + i);
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    date.setDate(date.getDate() + 7);
                }
            } else {
                date.setDate(date.getDate() + 7);
            }
            break;
    }

    return date;
}

// Format interval display
function formatInterval(interval) {
    switch (interval.type) {
        case 'days':
            return `Every ${interval.value} day${interval.value > 1 ? 's' : ''}`;
        case 'weeks':
            return `Every ${interval.value} week${interval.value > 1 ? 's' : ''}`;
        case 'weekdays':
            return 'Weekdays only';
        case 'weekends':
            return 'Weekends only';
        case 'custom':
            const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            if (!interval.customDays || interval.customDays.length === 0) return 'Custom';
            return interval.customDays.map(d => days[d]).join(', ');
        default:
            return 'Unknown';
    }
}

// Format date for display
function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

// Render alarms list
function renderAlarms() {
    if (alarms.length === 0) {
        alarmsList.innerHTML = '<p class="empty-state">No alarms yet. Create your first recurring alarm above!</p>';
        return;
    }

    alarmsList.innerHTML = alarms.map(alarm => `
        <div class="alarm-item ${alarm.enabled ? '' : 'disabled'}" data-id="${alarm.id}">
            <div class="alarm-info">
                <h3>${escapeHtml(alarm.title)}</h3>
                <p>${formatInterval(alarm.interval)}</p>
                <p>Next: ${formatDate(alarm.nextTrigger)}</p>
            </div>
            <div class="alarm-actions">
                <button class="toggle-btn" onclick="toggleAlarm('${alarm.id}')" title="${alarm.enabled ? 'Disable' : 'Enable'}">
                    ${alarm.enabled ? '🔔' : '🔕'}
                </button>
                <button class="btn btn-danger btn-sm" onclick="deleteAlarm('${alarm.id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Toggle alarm
function toggleAlarm(id) {
    const alarm = alarms.find(a => a.id === id);
    if (alarm) {
        alarm.enabled = !alarm.enabled;
        saveAlarms();
        renderAlarms();
    }
}

// Delete alarm
function deleteAlarm(id) {
    if (confirm('Are you sure you want to delete this alarm?')) {
        alarms = alarms.filter(a => a.id !== id);
        saveAlarms();
        renderAlarms();
    }
}

// Save alarms to localStorage
function saveAlarms() {
    localStorage.setItem('recurringAlarms', JSON.stringify(alarms));
}

// Load alarms from localStorage
function loadAlarms() {
    const stored = localStorage.getItem('recurringAlarms');
    if (stored) {
        alarms = JSON.parse(stored);
    }
}

// Start alarm checker
function startAlarmChecker() {
    // Check every second
    checkInterval = setInterval(checkAlarms, 1000);
}

// Check if any alarms should trigger
function checkAlarms() {
    const now = new Date();

    for (const alarm of alarms) {
        if (!alarm.enabled) continue;

        const nextTrigger = new Date(alarm.nextTrigger);

        // Check if alarm should trigger (within this second)
        if (nextTrigger <= now) {
            triggerAlarm(alarm);

            // Calculate next occurrence
            const newNext = getNextOccurrence(
                nextTrigger,
                alarm.interval.type,
                alarm.interval.value,
                alarm.interval.customDays
            );
            alarm.nextTrigger = newNext.toISOString();
            alarm.lastTriggered = now.toISOString();
        }
    }

    saveAlarms();
}

// Trigger alarm
function triggerAlarm(alarm) {
    currentAlarmId = alarm.id;

    // Show modal
    notificationTitle.textContent = alarm.title;
    const nextOccurrence = getNextOccurrence(
        new Date(alarm.nextTrigger),
        alarm.interval.type,
        alarm.interval.value,
        alarm.interval.customDays
    );
    notificationNext.textContent = `Next: ${formatDate(nextOccurrence.toISOString())}`;
    notificationModal.classList.remove('hidden');

    // Play sound
    playAlarmSound();

    // Show browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Alarm!', {
            body: alarm.title,
            icon: '🔔'
        });
    }
}

// Play alarm sound
let audioContext = null;
function playAlarmSound() {
    try {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        // Play a simple beep pattern
        const playBeep = (time, freq, duration) => {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.frequency.value = freq;
            oscillator.type = 'sine';

            gainNode.gain.setValueAtTime(0.5, time);
            gainNode.gain.exponentialRampToValueAtTime(0.01, time + duration);

            oscillator.start(time);
            oscillator.stop(time + duration);
        };

        const now = audioContext.currentTime;
        // Play three beeps
        playBeep(now, 880, 0.2);
        playBeep(now + 0.25, 880, 0.2);
        playBeep(now + 0.5, 880, 0.4);
    } catch (e) {
        console.log('Audio not supported');
    }
}

// Handle snooze
function handleSnooze() {
    if (currentAlarmId) {
        const alarm = alarms.find(a => a.id === currentAlarmId);
        if (alarm) {
            // Snooze for 5 minutes
            const snoozeTime = new Date(Date.now() + 5 * 60 * 1000);
            alarm.nextTrigger = snoozeTime.toISOString();
            saveAlarms();
        }
    }
    closeModal();
}

// Handle dismiss
function handleDismiss() {
    if (currentAlarmId) {
        const alarm = alarms.find(a => a.id === currentAlarmId);
        if (alarm) {
            // Calculate next occurrence and update
            const newNext = getNextOccurrence(
                new Date(),
                alarm.interval.type,
                alarm.interval.value,
                alarm.interval.customDays
            );
            alarm.nextTrigger = newNext.toISOString();
            saveAlarms();
        }
    }
    closeModal();
}

// Close modal
function closeModal() {
    notificationModal.classList.add('hidden');
    currentAlarmId = null;
}

// Make functions globally available
window.toggleAlarm = toggleAlarm;
window.deleteAlarm = deleteAlarm;

// Start the app
init();
