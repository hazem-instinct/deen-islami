/* The reminder before the adhan, in a real voice.

   The app asks the device to say «اقتربت صلاة الفجر» and so on. This plays a real
   recording of a muezzin announcing «اقتربت الصلاة» instead, and leaves every other
   utterance untouched. The prayer name is in the notification text. If the recording
   cannot play, the device voice still says the reminder. */
(function () {
    var CLIP = 'https://archive.org/download/eqtrabt_elsalat_2_202508/eqtrabt_elsalat_2.mp3';
    var synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') return;
    var speak = synth.speak.bind(synth);
    var clip = null;
    function isReminder(text) {
        return /اقتربت\s+صلاة/.test(text || '');
    }
    synth.speak = function (utterance) {
        var text = utterance && utterance.text ? utterance.text : '';
        if (!isReminder(text)) return speak(utterance);
        try {
            if (!clip) {
                clip = new Audio();
                clip.preload = 'auto';
                clip.src = CLIP;
            }
            clip.volume = typeof utterance.volume === 'number' ? utterance.volume : 1;
            clip.currentTime = 0;
            var fell = false;
            var fall = function () {
                if (fell) return;
                fell = true;
                speak(utterance);
            };
            var playing = clip.play();
            if (playing && playing.catch) playing.catch(fall);
            return undefined;
        } catch (error) {
            return speak(utterance);
        }
    };
})();
