'use strict';

var asciimath;

(function(window) {

// ---- globals ----

var doc = window.document;
var body = doc.body;
var explorer = navigator.userAgent;
var url;    // 'A2', '%234', '3-1'
var filename; // 'A2', '#4',   '3-1'  // replace leading '%23' with '#'
var abbr;   // 'A',  '#',    '3-'
var urlAbbr;  // 'A',  '%234', '3-'
var index;    // 2,    4,      1
var scripts = doc.getElementsByTagName('script');
var scriptName = scripts[scripts.length-1].getAttribute('src');
var prefix = scriptName.slice(0, scriptName.indexOf('js'));
const settings = {
  nonu: false,
}

// 重定向到首页
if (window.parent === window) {
  var replaced = location.pathname
    .replace(/(\/note\/|\/)/, '$1#')
    .replace(/\.html$/, '')
  if (location.hash) replaced += location.hash.replace('#', '/')
  location.href = replaced
  console.log('redirect:', replaced)
}

if (typeof asciimath == 'undefined')
    asciimath = {};
if (typeof asciimath.katexpath == 'undefined')
  asciimath.katexpath = prefix + 'js/katex.min.js';


// ---- functions ----

// 假装在用 jquery
function $(str, children) {
  if (typeof(str) == 'string') {
    var len = str.length;
    if (str[0] == '#')
      return doc.getElementById(str.slice(1));
    if (str[0] == '.')
      return doc.getElementsByClassName(str.slice(1));
    if (str[0] == '<' && str[len-1] == '>') {
      var elem = doc.createElement(str.slice(1,len-1));
      if (typeof(children) == 'string')
        elem.innerHTML = children;
      else if (children instanceof Node)
        elem.appendChild(children);
      else if (children instanceof Array) {
        for (c of children)
          elem.appendChild(c);
      }
      return elem;
    }
    if (len > 0)
      return doc.getElementsByTagName(str);
  }
  if (typeof(str) == 'undefined') {
    return doc.createDocumentFragment();
  }
}

function $text(str) {
  return doc.createTextNode(str);
}

function getParams(str) {
  var ret = {};
  var i = str.indexOf('?');
  if (i != -1) {
    var strs = str.substr(i+1).split("&");
    for (var i = 0; i < strs.length; ++i) {
      var splits = strs[i].split('=');
      // decodeURI() doesn't work
      ret[splits[0]] = unescape(splits[1]);
    }
  }
  return ret;
}

function init() {
  url = window.location.pathname.split('/');
  url = url[url.length-1].split('.')[0];
  filename = unescape(url);

  // locate first digit, or the first char after '-'
  var indexOfMinus = filename.indexOf('-');
  var i = filename.search(/[0-9]/);
  if (indexOfMinus > i) {
    i = indexOfMinus + 1;
  }

  abbr = filename.substring(0, i);
  urlAbbr = (abbr === '#' ? '%23' : abbr);
  index = parseInt(filename.substring(i));
}

function loadMath() {
  var newScript = $('<script>');
  newScript.src = prefix + 'js/asciimath.js';
  body.appendChild(newScript);
}

function loadComment () {
  var vcomments = $('<div>')
  vcomments.id = 'vcomments'
  body.appendChild(vcomments)
  loadScript('https://unpkg.com/valine/dist/Valine.min.js', function () {
    new Valine({
      el: '#vcomments',
      appId: 'Tcw3DWs4zVh0M2U3LCQhYjGY-gzGzoHsz',
      appKey: 'DJRTO1w97BJxyEq01LRXuBys',
      placeholder: '欢迎留言! 支持 **markdown** 和 asciimath 公式: \\`a^2 + b^2 = c^2\\`'
    })
    renderComment()
  }, true) // defer
}

// Valine 官方未提供 API, 故采用轮询方式渲染公式
function renderComment() {
  var renderInterval = setInterval(function () {
    var commentDOM = doc.querySelector('#vcomments .vcards')
    if (commentDOM) {
      console.log('render comment')
      doc.querySelector('#vcomments .vsubmit')
         .addEventListener('click', renderComment)
      setTimeout(() => {
        asciimath.render(commentDOM)
      }, 1000)
      clearInterval(renderInterval)
    }
  }, 1000)
}

function loadScript(url, callback, defer) {
  var script = doc.createElement('script')
  script.type = 'application/javascript'
  script.src = url;
  if (!defer) {
    script.onload = callback
  } else {
    script.setAttribute('async', 'true') // defer 对于动态 script 是无效的
    script.onload = function () {
      if (typeof window.onload == 'function') {
        var existing = window.onload
        window.onload = function() {
          existing()
          callback()
        }
      } else {
        window.onload = callback
      }
    }
  }
  body.appendChild(script);
}

function makeModified() {
  var modified = $('<span>');
  modified.id = 'last-modified';
  modified.innerHTML = doc.lastModified;
  body.insertBefore(modified, body.firstChild);
}

function makeH1() {
  const zhname = {
    '#': '附录篇',
    'A': '分析篇',
    'AL': '算法篇',
    'D': '离散篇',
    'E': '方程篇',
    'G': '几何篇',
    'I': '代数篇',
    'S': '概率统计篇'
  };
  const h1 = $('<h1>');
  const title = $('title')[0];
  settings.nonu = title.classList.contains('nonu-all')
  if (settings.nonu || title.classList.contains('nonu')) {
    h1.innerHTML = doc.title;
  } else {
    h1.innerHTML = zhname[abbr] || '';
    h1.innerHTML += filename + ' ' + doc.title;
  }
  const toc = $('<ul>');
  toc.id = 'toc';
  toc.classList.add('toc');
  body.insertBefore(toc, body.firstChild);
  makeModified();
  body.insertBefore(h1, body.firstChild);
}

var Sname = function() {
  return $text(filename);
};

var Sname_num = function(word, i) {
  var newItem = $('<b>');
  newItem.innerHTML = word + filename + '-' + (i+1);
  return newItem;
};

var Snum = function(word, i) {
  var newItem = $('<b>');
  newItem.innerHTML = word + (i+1);
  return newItem;
};

var Svoid = function(word) {
  var newItem = $('<b>');
  newItem.innerHTML = word;
  return newItem;
};

var Slarge = function(word) {
  var newItem = $('<span>');
  newItem.style.fontSize = '2em';
  newItem.innerHTML = word;
  return newItem;
};

var Sformula = function(word, i) {
  return '(' + filename + '-' + (i+1) + ')';
};

function decorate(list) {
  for (var i = 0; i < list.length; ++i) {
    var elem = ( list[i].getBy === 'class'
      ? doc.getElementsByClassName(list[i].name)
      : doc.getElementsByTagName(list[i].name)
    );

    if (list[i].style === Sformula) {
      for (var j = 0; j < elem.length; ++j) {
        if (!elem[j].innerText) {
          elem[j].innerText = list[i].style(list[i].word, j);
        }
        elem[j].caption = elem[j].innerText
      }
    } else {
      for (var j = 0; j < elem.length; ++j) {
        if (settings.nonu || elem[j].classList.contains('nonu')) {
          continue;
        }
        var newNode = list[i].style(list[i].word, j);
        elem[j].caption = newNode.innerHTML;
        if (list[i].placeAfter) {
          elem[j].appendChild(newNode);
          newNode.innerHTML += ' ' + elem[j].title
        } else {
          var space = $text(' ');
          elem[j].insertBefore(space, elem[j].firstChild);
          elem[j].insertBefore(newNode, elem[j].firstChild);
        }
      }
    }
  }
}

function decorateHeading(maxLevel) {
  if (maxLevel < 2)
    return;
  if (maxLevel > 6)
    maxLevel = 6;
  var select = "h2,h3,h4,h5,h6".substr(0, (maxLevel-2)*3 + 2);
  //console.log(select);
  var elem = doc.querySelectorAll(select);

  var i = 0;
  var toc = $('#toc');
  if (elem.length == 0) {
    return toc.classList.remove('toc');
  }
  var level = parseInt(elem[i].nodeName[1]);
  var nums = [filename];

  function decorateH(lastLevel, parentNode) {
    var cnt = 0;
    if (level > lastLevel) {
      nums.push(cnt);
      decorateH(lastLevel+1, parentNode);
    }
    while (level == lastLevel) {
      var li;
      if (!settings.nonu && !elem[i].classList.contains('nonu')) {
        var space = $text(' ');
        elem[i].insertBefore(space, elem[i].firstChild);
        var newNode = $('<b>');
        elem[i].caption = newNode.innerHTML
          = nums.join('-') + '-' + (++cnt);
        elem[i].insertBefore(newNode, elem[i].firstChild);
        elem[i].id = elem[i].caption

        var a = $('<a>', elem[i].innerText);
        a.setAttribute('href', '#' + elem[i].id);
        li = $('<li>', a);
        parentNode.appendChild(li);
        //console.log(elem[i]);
      }
      ++i;
      if (i == elem.length) return;
      level = parseInt(elem[i].nodeName[1]);
      if (level > lastLevel) {
        nums.push(cnt);
        var ul = $('<ul>');
        if (li) {
          li.appendChild(ul);
        }
        decorateH(lastLevel+1, ul);
      }
    }
    nums.pop();
  }
  decorateH(2, toc);
}

/* select text on click
function selectText(id) {
  var text = doc.getElementById(id);
  var range;
  if (body.createTextRange) {
    range = body.createTextRange();
    range.moveToElementText(text);
    range.select();
  } else if (window.getSelection) {
    var selection = window.getSelection();
    range = doc.createRange();
    range.selectNodeContents(text);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
element.onclick = function() {
   selectText("output");
}
*/

function enableCopyCode()
{
  function copyCode(pre)
  {
    return function() {
      var textarea = $('<textarea>');
      textarea.value = pre.innerText;
      body.appendChild(textarea);
      textarea.select();
      doc.execCommand('copy');
      body.removeChild(textarea);
      var notify = $('<div>');
      notify.innerText = '复制成功';
      notify.id = 'notify';
      body.appendChild(notify);
      setTimeout(function(){body.removeChild(notify)}, 1000);
    }
  }

  var pres = $('pre');
  for (var i = 0; i < pres.length; ++i) {
    pres[i].ondblclick = copyCode(pres[i]);
    pres[i].title = '双击复制';
  }
}

function hideAnswer(list) {
  for (var i = 0; i < list.length; ++i) {
    var answers = doc.getElementsByClassName(list[i].name);
    for (var j = 0; j < answers.length; ++j) {
      var button = $('<button>');
      var id = answers[j].id;
      if (!id) {
        id = list[i].name + '-' + filename + '-' + (j+1);
        answers[j].id = id;
      }
      button.onclick = toggleShowAnswer(id);
      button.innerHTML = list[i].word;
      button.classList.add('toggle-answer');
      answers[j].parentElement.insertBefore(button, answers[j]);
      answers[j].classList.add('hidden');
    }
  }
}

function toggleShowAnswer(id) {
  var box = doc.getElementById(id);
  return function() {
    this.classList.toggle('answer-shown');
    box.classList.toggle('hidden');
    /*
    if (box.classList.contains('hidden')) {
      box.style.height = '0'
    } else {
      box.style.height = box.scrollHeight + 'px' // scrollHeight 动画有性能问题
    }
    */
  };
}

function refPreview(elem, refed) {
  var div = $('<div>');
  var preview = $('<div>');
  elem.onmouseover = function(e) {
    if (refed.classList.contains('img')) {
      div.classList.add('img');
      div.innerHTML = refed.innerHTML;
    } else {
      div.classList.remove('img');
      div.innerHTML = '';
      div.appendChild(refed.cloneNode(true));
    }
    preview.appendChild(div);
    preview.classList.add('ref-preview');
    preview.style.left = e.clientX + 'px';
    if (window.innerHeight - e.clientY < 200) {
      preview.style.top = e.clientY - 50 + 'px';
      preview.classList.add('ref-preview-top');
      preview.classList.remove('ref-preview-bottom');
    } else {
      preview.style.top = e.clientY + 'px';
      preview.classList.add('ref-preview-bottom');
      preview.classList.remove('ref-preview-top');
    }
    body.appendChild(preview);
  };
  elem.onmouseout = function() {
    if (preview) {
      body.removeChild(preview);
    }
  };
}

function makeReference() {
  var refs = $('.ref');
  for (var i = 0; i < refs.length; ++i) {
    var j = refs[i].href.indexOf('#');
    var id = refs[i].href.substring(j+1);
    var refed = doc.getElementById(id);
    if (refed) {
      var text = refs[i].textContent.trim();
      if (!text) {
        refs[i].innerHTML = refed.caption || '??';
      }
      if (refed.classList.contains('label')) {
        refPreview(refs[i], refed.parentNode);
      } else {
        refPreview(refs[i], refed);
      }
    } else {
      console.warn('reference "' + id + '" not found');
    }
  }
}

function makePhantom() {
  var labels = $('.label');
  for (var i = 0; i < labels.length; ++i) {
    var label = labels[i];
    var parent = label.parentElement;

    var phantom = label.cloneNode(true);
    phantom.className = 'label-phantom';
    phantom.removeAttribute('id');
    parent.insertBefore(phantom, parent.firstChild);
  }
}

function setDefaults(elem, dict) {
  for (var attr in dict) {
    if (!elem.getAttribute(attr))
      elem.setAttribute(attr, dict[attr]);
  }
}

function makeSvg() {
  var rects = $('rect');
  for (var i = 0; i < rects.length; ++i) {
    setDefaults(rects[i], {
      height: '30',
      width: '80',
      rx: '10',
      ry: '10'
    });
  }
}

function loadSvg() {
  ;[...document.querySelectorAll('svg[src]')].forEach(async svg => {
    const src = svg.getAttribute('src')
    const content = await fetch(src).then(res => res.text())
    svg.outerHTML = content
  })
}

function previewImg() {
  [...$('.img')].forEach(v => {
    if (v.querySelector('canvas')) return // 节点含有 canvas 时禁用预览功能
    v.onclick = () => {
      const img = v.cloneNode(true)
      ;[...img.querySelectorAll('img, svg')].forEach(v => {
        v.draggable = false
        v.style.background = '#fff'
      })
      const label = img.querySelector('b')
      if (label) label.style.color = '#fff'
      img.transform = {
        scale: 1,
        x: 0,
        y: 0,
      }
      Object.assign(img.style, {
        position: 'fixed',
        background: 'rgba(0, 0, 0, 0.5)',
        padding: '40px',
        top: '-100%',
        left: '-100%',
        right: '-100%',
        bottom: '-100%',
        margin: '0',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: '1',
        transformOrigin: 'top left',
      })
      document.body.appendChild(img)
      const between = (x, min, max) => {
        if (x < min) return min
        if (x > max) return max
        return x
      }
      // 元素未变换时的中心 (即 transform-origin) 在 client 坐标系中的位置。
      // 平移会带着元素中心一起移动, 用包围盒中心减去当前平移量即可还原。
      const getOrigin = () => {
        const { x, y } = img.transform
        const rect = img.getBoundingClientRect()
        return [rect.left - x, rect.top - y]
      }
      const transform = () => {
        const { scale, x, y } = img.transform
        img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      }
      // 以 client 坐标 (px, py) 为中心缩放到 scale, 并调整平移使该点下的图像保持不动
      const zoomAt = (px, py, scale) => {
        const { scale: curScale, x, y } = img.transform
        const nextScale = between(scale, 1, 4)
        if (nextScale === curScale) return
        const [cx, cy] = getOrigin()
        const k = nextScale / curScale
        img.transform.scale = nextScale
        img.transform.x = px - cx - (px - cx - x) * k
        img.transform.y = py - cy - (py - cy - y) * k
      }
      img.onwheel = (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (!e.deltaY) return
        // 以鼠标指针为中心缩放
        zoomAt(e.clientX, e.clientY, img.transform.scale + (e.deltaY > 0 ? -.5 : .5))
        transform()
      }

      const pointsOf = (e) => e.touches
        ? [...e.touches].map(t => [t.clientX, t.clientY])
        : [[e.clientX, e.clientY]]

      let gesture = null
      let moved = false // 是否发生过拖动或缩放, 用于区分单击(关闭)与手势
      let detach = () => {} // 解绑本次手势挂载的文档事件

      const onPointerMove = (e) => {
        if (!gesture) return
        const points = pointsOf(e)
        if (gesture.mid) {
          // 双指: 以两指中点为中心缩放, 并让该中点下的图像跟随手指中点移动
          if (points.length < 2) return
          const [p1, p2] = points
          const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
          const midX = (p1[0] + p2[0]) / 2
          const midY = (p1[1] + p2[1]) / 2
          const nextScale = between(gesture.scale * dist / gesture.dist, 1, 4)
          const k = nextScale / gesture.scale
          img.transform.scale = nextScale
          img.transform.x = midX - gesture.cx - (gesture.mid[0] - gesture.cx - gesture.x) * k
          img.transform.y = midY - gesture.cy - (gesture.mid[1] - gesture.cy - gesture.y) * k
        } else {
          // 单指/鼠标: 平移
          const [p] = points
          const dx = p[0] - gesture.point[0]
          const dy = p[1] - gesture.point[1]
          img.transform.x = gesture.x + dx
          img.transform.y = gesture.y + dy
          if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true
        }
        transform()
      }

      const onPointerUp = (e) => {
        detach()
        if (e.touches && e.touches.length) {
          // 还有手指按在屏幕上, 以剩余手指重新开始手势
          begin(pointsOf(e), true)
          return
        }
        const wasMoved = moved
        gesture = null
        moved = false
        if (!wasMoved) {
          img.onwheel = null
          img.onmousedown = null
          img.ontouchstart = null
          document.body.removeChild(img)
        }
      }

      const begin = (points, isContinue) => {
        detach()
        if (!isContinue) moved = false
        const [p1, p2] = points
        const { x, y, scale } = img.transform
        const [cx, cy] = getOrigin()
        if (p2) {
          // 双指手势: 记录起始中点、两指距离与当前变换
          gesture = {
            x, y, scale, cx, cy,
            mid: [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2],
            dist: Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1,
          }
          moved = true // 双指手势不触发单击关闭
        } else {
          gesture = { x, y, scale, cx, cy, point: p1 }
        }
        document.addEventListener('mousemove', onPointerMove)
        document.addEventListener('mouseup', onPointerUp)
        document.addEventListener('touchmove', onPointerMove, true)
        document.addEventListener('touchend', onPointerUp, true)
        document.addEventListener('touchcancel', onPointerUp, true)
        detach = () => {
          document.removeEventListener('mousemove', onPointerMove)
          document.removeEventListener('mouseup', onPointerUp)
          document.removeEventListener('touchmove', onPointerMove, true)
          document.removeEventListener('touchend', onPointerUp, true)
          document.removeEventListener('touchcancel', onPointerUp, true)
          detach = () => {}
        }
      }

      img.onmousedown = img.ontouchstart = (e) => {
        e.preventDefault() // prevent scroll on mobile
        // 新增手指时也会触发 touchstart, 直接以当前所有手指重新记录基准
        begin(pointsOf(e))
      }
    }
  })
}

function makeTabs () {
  const onFooterClick = (e) => {
    if (e.target.tagName.toLowerCase() !== 'a') return
    ;[...e.currentTarget.querySelectorAll('a')].forEach(a => a.classList.remove('active'))
    e.target.classList.add('active')
  }
  ;[...document.querySelectorAll('.tabs-footer')].forEach(footer => {
    footer.addEventListener('click', onFooterClick)
  })
}

/*
function wrapIOS() {
  if (/iphone|ipad|ipod/i.test(explorer)) {
    // move everything into wrapper
    var wrapper = doc.createElement('div');
    wrapper.id = 'ios-wrapper';
    var node;
    while (node = body.firstChild) {
      wrapper.appendChild(node);
    }
    body.appendChild(wrapper);
  }
}
*/

// make formula/table scrollable on overflow
function wrap(L) {
  for (var i = 0; i < L.length; ++i) {
    var div = $('<div>');
    div.className = 'scroll-wrapper';
    L[i].parentElement.insertBefore(div, L[i]);
    div.appendChild(L[i]);
  }
}

// ---- data & function call ----

var params = getParams(scriptName);
//console.log(params);

init();
//makeNav();
makeH1();   // call makeH1() before decorate()

decorateHeading(3);
makeSvg();
loadSvg();
previewImg();
makeTabs();

decorate([
  //{name:'read-important',getBy:'class',word:'&#x1f4d6;',style:Slarge},
  {name:'title', getBy:'tag', word:'', style:Sname},
  {name:'example', getBy:'class', word:'例', style:Sname_num},
  {name:'remark', getBy:'class', word:'注', style:Sname_num},
  {name:'question', getBy:'class', word:'问题', style:Sname_num},
  {name:'conjecture', getBy:'class', word:'猜想', style:Sname_num},
  {name:'hypothesis', getBy:'class', word:'假设', style:Sname_num},
  {name:'theorem', getBy:'class', word:'定理', style:Sname_num},
  {name:'law', getBy:'class', word:'定律', style:Sname_num},
  {name:'proposition', getBy:'class', word:'命题', style:Sname_num},
  {name:'definition', getBy:'class', word:'定义', style:Sname_num},
  {name:'lemma', getBy:'class', word:'引理', style:Sname_num},
  {name:'corollary', getBy:'class', word:'推论', style:Sname_num},
  {name:'algorithm', getBy:'class', word:'算法', style:Sname_num},
  {name:'data-structure', getBy:'class', word:'数据结构', style:Sname_num},
  {name:'construction',getBy:'class', word:'作图', style:Sname_num},
  {name:'img', getBy:'class', word:'图', style:Sname_num, placeAfter:true},
  {name:'principle', getBy:'class', word:'原理', style:Sname_num},
  {name:'axiom', getBy:'class', word:'公理', style:Sname_num},
  {name:'property', getBy:'class', word:'性质', style:Sname_num},
  {name:'label', getBy:'class', word:'', style:Sformula},
  {name:'label-phantom', getBy:'class', word:'', style:Sformula},
]);

hideAnswer([
  {name:'proof', word:'证'},
  {name:'solution', word:'解'},
  {name:'answer', word:'答'},
  {name:'collapse', word:'展开'},
  {name:'toc', word:'目录'},
]);

//if (params.type == 'math' || params.loadmath) {
  loadMath();
//}

//if (params.type == 'cs') {
  enableCopyCode();
//}

makeReference(); // call makeReference() after decorate()
makePhantom();
//wrapIOS(); // call this after decorate()
//toggleHideHeader();
wrap($('.formula'));
wrap($('table'));

// event handler from parent window
//doc.onkeyup = window.handleKeyboard || null;
/*
doc.onkeyup = function (e) {
  if (e.keyCode == 'D'.charCodeAt(0)) {
    body.classList.toggle('dark')
  }
}*/

// 在 load math 之后调用
if (/^https?:$/.test(location.protocol) && location.hostname !== 'localhost')
  loadComment()

})(window);
