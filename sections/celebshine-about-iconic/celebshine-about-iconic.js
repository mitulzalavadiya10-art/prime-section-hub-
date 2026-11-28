(function () {
  var TxtType = function (el, toRotate, period) {
    this.toRotate = toRotate;
    this.el = el;
    this.loopNum = 0;
    this.period = parseInt(period, 10) || 2000;
    this.txt = '';
    this.isDeleting = false;
    this.tick();
  };

  TxtType.prototype.tick = function () {
    var i = this.loopNum % this.toRotate.length;
    var fullTxt = this.toRotate[i];

    if (this.isDeleting) {
      this.txt = fullTxt.substring(0, this.txt.length - 1);
    } else {
      this.txt = fullTxt.substring(0, this.txt.length + 1);
    }

    this.el.innerHTML = '<span class="wrap">' + this.txt + '</span>';

    var that = this;
    var delta = 200 - Math.random() * 100;

    if (this.isDeleting) {
      delta /= 2;
    }

    if (!this.isDeleting && this.txt === fullTxt) {
      delta = this.period;
      this.isDeleting = true;
    } else if (this.isDeleting && this.txt === '') {
      this.isDeleting = false;
      this.loopNum++;
      delta = 500;
    }

    setTimeout(function () {
      that.tick();
    }, delta);
  };

  function initTypewriter() {
    var elements = document.querySelectorAll('.celebshine-typewriter-target');
    for (var i = 0; i < elements.length; i++) {
      var toRotate = elements[i].getAttribute('data-type');
      var period = elements[i].getAttribute('data-period');
      if (toRotate && !elements[i].classList.contains('typewriter-initialized')) {
        elements[i].classList.add('typewriter-initialized');
        try {
          var parsedWords;
          if (toRotate.trim().startsWith('[')) {
            parsedWords = JSON.parse(toRotate);
          } else {
            parsedWords = toRotate.split(',').map(function(s) { return s.trim(); });
          }
          new TxtType(elements[i], parsedWords, period);
        } catch (e) {
          var fallbackWords = toRotate.split(',').map(function(s) { return s.trim(); });
          new TxtType(elements[i], fallbackWords, period);
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTypewriter);
  } else {
    initTypewriter();
  }

  document.addEventListener('shopify:section:load', initTypewriter);
})();
