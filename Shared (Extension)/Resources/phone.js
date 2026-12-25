/*
 * On a phone the keyboard covers the lower half of the popup, and Firefox
 * neither resizes the page nor scrolls a field above it. So when a field low
 * down gets focus, make room under it and bring it to the top.
 */
document.addEventListener('DOMContentLoaded', function () {
    if (!window.matchMedia('(hover: none)').matches) return;
    const SCROLLERS = '.popup-main-scroll, .settings-modal-scroll, .edit-dialog-scroll';
    let leaving = null;

    document.addEventListener('focusin', function (e) {
        const field = e.target;
        if (!field.matches('textarea, input:not([type="checkbox"])')) return;
        const scroller = field.closest(SCROLLERS);
        if (!scroller) return;
        clearTimeout(leaving);
        // Wait for whatever opened with the field to be laid out.
        requestAnimationFrame(function () {
            const block = field.closest('.a-toggle, .timer-editor, .feature-panel, .settings-row, .edit-dialog-field') || field;
            if (block.getBoundingClientRect().bottom < window.innerHeight * 0.5) return;
            scroller.classList.add('has-keyboard-room');
            scroller.scrollTop += block.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
        });
    });

    document.addEventListener('focusout', function () {
        clearTimeout(leaving);
        // Late enough that a button being tapped doesn't move away from under the finger.
        leaving = setTimeout(function () {
            document.querySelectorAll('.has-keyboard-room').forEach(el => el.classList.remove('has-keyboard-room'));
        }, 500);
    });
});
