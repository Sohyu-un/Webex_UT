(() => {
  const measurementId = document.querySelector('meta[name="ga4-measurement-id"]').content.trim();
  const url = new URL(window.location.href);
  const scenario = url.searchParams.get('scenario');
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;

  const isScenario = /^[123]$/.test(scenario || '');
  const participant = url.searchParams.get('participant') || '';
  const context = {
    ...(isScenario && { scenario_id: 'scenario_' + scenario }),
    ...(/^P[0-9]{2,6}$/.test(participant) && { participant_code: participant }),
    ...(url.searchParams.get('ga_debug') === '1' && { debug_mode: true })
  };

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', measurementId, {
    page_location: url.origin + url.pathname,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(tag);

  const startedAt = performance.now();
  let step = 0;
  const completedTasks = new Set();
  const elapsedMs = () => Math.round(performance.now() - startedAt);

  function completeTask(task) {
    if (completedTasks.has(task)) return;
    completedTasks.add(task);
    gtag('event', 'ut_task_complete', {
      ...context,
      scenario_id: 'scenario_' + task,
      step_number: step,
      elapsed_ms: elapsedMs()
    });
  }

  function track(action, value) {
    gtag('event', 'ut_action', {
      ...context,
      action_name: action,
      ...(value !== undefined && { action_value: String(value) }),
      step_number: ++step,
      elapsed_ms: elapsedMs()
    });
  }

  if (isScenario) gtag('event', 'ut_scenario_start', context);

  const controls = {
    'caption-settings-toggle': 'caption_settings',
    'caption-options-toggle': 'caption_menu',
    'transcription-toggle': 'transcription_open',
    'transcription-close': 'transcription_close',
    'speech-toggle': 'speech_panel',
    'speech-close': 'speech_close'
  };
  const expandedValue = button => button.hasAttribute('aria-expanded')
    ? (button.getAttribute('aria-expanded') === 'true' ? 'open' : 'close')
    : undefined;

  const captionSize = document.getElementById('caption-text-size');
  const initialCaptionSize = Number(captionSize.defaultValue);
  let captionMoved = false;
  function checkCaptionTask() {
    if (captionMoved && Number(captionSize.value) > initialCaptionSize) {
      completeTask('1');
    }
  }

  const speechPanel = document.getElementById('speech-panel');
  const listenLanguage = document.getElementById('speech-listen-language');
  function checkSpeechTask() {
    if (speechPanel.dataset.requestState === 'active' && listenLanguage.dataset.value === 'en') {
      completeTask('3');
    }
  }

  let deadlineShown = false;
  const transcriptionToggle = document.getElementById('transcription-toggle');
  const deadlineEntry = document.getElementById('transcription-testing-deadline');
  const observer = new IntersectionObserver(entries => {
    if (expandedValue(transcriptionToggle) !== 'open') return;
    if (entries.some(entry => entry.intersectionRatio >= 0.9)) {
      deadlineShown = true;
      track('transcription_deadline_visible');
      observer.disconnect();
    }
  }, { threshold: 0.9 });
  observer.observe(deadlineEntry);

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;

    if (Object.hasOwn(controls, button.id)) {
      track(controls[button.id], expandedValue(button));
      if (button.id === 'transcription-close' && deadlineShown) completeTask('2');
    } else if (button.matches('[data-caption-theme]')) {
      track('caption_theme', button.dataset.captionTheme);
    } else if (button.closest('#speech-language-options')) {
      track('speech_language_selected', button.dataset.value);
      checkSpeechTask();
    } else if (button.closest('#speech-voice-options')) {
      track('speech_voice_selected', button.dataset.value);
    } else if (button.matches('.speech-panel__request')) {
      track('speech_translation_requested');
    } else if (button.matches('.speech-panel__start')) {
      track('speech_translation', speechPanel.dataset.requestState === 'active' ? 'on' : 'off');
      checkSpeechTask();
    } else if (button.matches('.meeting-toolbar button, .meeting-header button, .caption-overlay button')) {
      track('other_control_clicked', button.getAttribute('aria-label') || 'layout');
    }
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'caption-text-size') {
      track('caption_text_size', event.target.getAttribute('aria-valuetext'));
      checkCaptionTask();
    } else if (event.target.matches('[name="caption-position"]')) {
      track('caption_position', event.target.value);
      captionMoved = true;
      checkCaptionTask();
    }
  });

  document.addEventListener('speech-option-opened', event => {
    track(event.detail === 'speech-voice' ? 'speech_voice_menu' : 'speech_language_menu');
  });
  document.addEventListener('caption-moved', () => {
    track('caption_moved');
    captionMoved = true;
    checkCaptionTask();
  });
})();
