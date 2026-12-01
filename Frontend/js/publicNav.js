(function () {
    'use strict';

    var navbar = document.getElementById('dNavbar');
    var burger = document.getElementById('dBurger');
    var menu = document.getElementById('dNavMenu');
    var year = document.getElementById('tahun');

    if (navbar) {
        var updateScrollState = function () {
            navbar.classList.toggle('is-scrolled', window.scrollY > 12);
        };
        updateScrollState();
        window.addEventListener('scroll', updateScrollState, { passive: true });
    }

    if (burger && menu) {
        burger.addEventListener('click', function () {
            var isOpen = menu.classList.toggle('is-open');
            burger.classList.toggle('is-open', isOpen);
            burger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });

        menu.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                menu.classList.remove('is-open');
                burger.classList.remove('is-open');
                burger.setAttribute('aria-expanded', 'false');
            });
        });
    }

    if (year) year.textContent = String(new Date().getFullYear());
}());
