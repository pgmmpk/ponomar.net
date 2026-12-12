/** JAVAscript stuff for Ponomar.net **/
var urlParams; // sometimes we have to keep track of the URL
(window.onpopstate = function () {
    var match,
        pl     = /\+/g,  // Regex for replacing addition symbol with a space
        search = /([^&=]+)=?([^&]*)/g,
        decode = function (s) { return decodeURIComponent(s.replace(pl, " ")); },
        query  = window.location.search.substring(1);

    urlParams = {};
    while (match = search.exec(query))
       urlParams[decode(match[1])] = decode(match[2]);
})();

// opens a new window
function openWindow (url) {
	window.open(url, "mailer", "scrollbars=1, height=600, left=150, top=150, width=500");
}

// Second, menologion navigation functions:
// Navigates between dates in the Menologion
function navigate3(month, day, year) {
	var location = "http://www.ponomar.net/cgi-bin/menologion.cgi?month=" + month + "&day=" + day + "&year=" + year;
	document.location = location;
}

function changeLocation(menuObj) {
	var i = menuObj.selectedIndex;
	if(menuObj.options[i].value) {
		window.location = menuObj.options[i].value;
	}
}

// Opens the Scripture readings for a particular day
function doReadings(book, chapter) {
	var url = 'http://www.ponomar.net/cgi-bin/bible.cgi?menu=no&book=' + book + '&reading=' + chapter;
	
	window.open(url, 'bible', 'height=600,width=1020,scrollbars=yes,resizable=yes');
}

function doLives(id) {
	var url = 'http://www.ponomar.net/cgi-bin/lives.cgi?id=' + id;
	window.open(url, 'life' + id, 'height=600,width=800,scrollbars=yes,resizable=yes');
}

// calendar control functions
function goDay(month, day, year) {
	// month == 1 -> January
	// ALL DATES ARE ON THE JULIAN CALENDAR REGARDLESS OF THE STYLE OF THE CONTROL
	var location = "http://www.ponomar.net/cgi-bin/menologion.cgi?month=" + month + "&day=" + day + "&year=" + year;

	top.location = location;
}

/** Code for the Scripture reader (Lectionary) **/
// Selects readings from the navigation form
function changeMe() {
	// change of chapter and / or verse
	try {
		document.forms["biblenav"].submit();
	} catch (err) {
		window.status = "Navigation error. Check the console and inform the webmaster.";
	}
}

function changeMe2() {
	// change of chapter and / or verse
	try {
		document.getElementById("reading").value = document.getElementById("chapter").value;
		document.forms["biblenav"].submit();
	} catch (err) {
		window.status = "Navigation error. Check the console and inform the webmaster.";
	}
}

var min=14;
var max=32;

function viewerFontSize(direction) {
	var zviewer = document.getElementById('zviewer');
	var expDate = new Date();
	
	if (zviewer.style.fontSize) {
		var s = parseInt(zviewer.style.fontSize.replace("px",""));
	} else {
		var s = 16;
	}
	
	try {
		var zbox = document.getElementById('fontsize');
		if (!direction) {
			// function called by SelectBox. Get new selection index
			direction = zbox.options[zbox.selectedIndex].value - s;
		} else {
			zbox.options[zbox.selectedIndex + direction].selected = true;
		}
	} catch (err) { }
	
	var n = s + direction;
	if (n >= min & n <= max) {
		zviewer.style.fontSize = n + "px";
		expDate.setDate(expDate.getDate() + 365);
		document.cookie = 'fontsize=' + n + ';expires=' + expDate.toGMTString() + ';path=/';
	}
}

function detach(uuid, file, notconvert) {
	var url = 'http://www.ponomar.net/cgi-bin/detached.cgi?uuid=' + uuid + '&file=' + file + '&notconvert=' + notconvert;
	var wid = Math.floor(Math.random()*10001);
	var zviewer = document.getElementById('zviewer');
	
	var height = zviewer.style.height;
	var width  = 630;
	
	window.open(url, wid, "scrollbars=1, height=" + height + ", left=50, top=50, width=" + width);
}

function viewerResize() {
	try {
		var re = new RegExp("fontsize"+"=[^;]+", "i");
		if (document.cookie.match(re)) {
			// we have a cookie
			var size = document.cookie.match(re)[0].split("=")[1];
			document.getElementById('zviewer').style.fontSize = size + "px";
		}
		else 
		{
			document.getElementById('zviewer').style.fontSize = "18px";
		}
	} catch (err) {}
	// set up the font size select box
	try {
		var zbox = document.getElementById('fontsize');
		size = document.getElementById('zviewer').style.fontSize;
		var s = parseInt(zviewer.style.fontSize.replace("px",""));
		var i = 0;
		for (j = min; j <= max; j++) {
			zbox.options[i] = new Option(j + " px", j);
			zbox.options[i].selected = (j == s);
			i++;
		}
	} catch (err) {}
	// initialize the Dictionary button stuff
	document.getElementById('zviewer').onmouseup = function(event) { return trapMice(event); };
	document.getElementById('zviewer').ontouchstart = function(event) { return touchMouse(event); };
}

function convert(uuid, file, notconvert) {
	var url = 'http://www.ponomar.net/cgi-bin/bookreader2.cgi?uuid=' + uuid + '&file=' + file + '&convert=' + notconvert;
	document.location.href = url;
	return false;
}

function navigationToggle() {
	
	document.getElementById('navigPane').style.display = document.getElementById('navigPane').style.display == 'none' ? 'block' : 'none';
}

function hideVerseNum() {
	var x = document.getElementsByTagName('span');
	for (i = 0; i < x.length; i++) {
		if (x[i].className != 'versenum') continue;
		x[i].style.display = x[i].style.display == 'none' ? 'inline' : 'none';
	}
}

function doStuff (language) {
	if (language == 'cu') {
		document.getElementById('entire').disabled = false;
		document.getElementById('selection').disabled = false;
		document.getElementById('diacritics').disabled = false;
	} else {
		document.getElementById('entire').disabled = true;
		document.getElementById('selection').disabled = true;
		document.getElementById('bibopt').checked = true;
		document.getElementById('diacritics').disabled = true;
	}
}
var androidInterval;

function touchMouse (ev) {
	androidInterval = setInterval ( 'trapMice(0)', 1000 );
}

function trapMice (ev) {
	var markerTextChar = "\ufeff";
	var markerTextCharEntity = "&#xfeff;";

	var markerEl;
	var markerId = "sel_" + new Date().getTime() + "_" + Math.random().toString().substr(2);

	var sel, range;
//	if (ev) ev.defaultPrevented = true;
	if (document.selection && document.selection.createRange) {
		range = document.selection.createRange().duplicate();
		range.collapse(false);

		// Create the marker element containing a single invisible character by creating literal HTML and insert it
		range.pasteHTML('<span id="' + markerId + '" style="position: relative;">' + markerTextCharEntity + '</span>');
		markerEl = document.getElementById(markerId);
	} else if (window.getSelection) {
		sel = window.getSelection();
		if (sel.getRangeAt) {
			range = sel.getRangeAt(0).cloneRange();
		} else {
			// Older WebKit doesn't have getRangeAt
			range.setStart(sel.anchorNode, sel.anchorOffset);
			range.setEnd(sel.focusNode, sel.focusOffset);

			// Handle the case when the selection was selected backwards (from the end to the start in the document)
			if (range.collapsed !== sel.isCollapsed) {
				range.setStart(sel.focusNode, sel.focusOffset);
				range.setEnd(sel.anchorNode, sel.anchorOffset);
			}
		}
		range.collapse(false);

		// Create the marker element containing a single invisible character using DOM methods and insert it
		markerEl = document.createElement("span");
		markerEl.id = markerId;
		markerEl.appendChild( document.createTextNode(markerTextChar) );
		range.insertNode(markerEl);
	} // end checking if selected text and creating invisible character
	var txt = "";

	if (window.getSelection) {
		txt = window.getSelection();
	} else if (document.getSelection) {
		txt = document.getSelection();
	} else if (document.selection) {
		txt = document.selection.createRange().text;
	}

	if (markerEl && txt != '') {
		// position our popup button
		var obj = markerEl;
		var x = 0, y = 0;
		do {
			x += obj.offsetLeft;
			y += obj.offsetTop;
		} while (obj = obj.offsetParent);
		y += 25;
		document.getElementById('dictbutton').style.left = x + 'px';
		document.getElementById('dictbutton').style.top = y + 'px';
		document.getElementById('dictbutton').style.display = 'block';
		markerEl.parentNode.removeChild(markerEl);
		clearInterval(androidInterval);
	} // end checking if an invisible character was created
	else {
		document.getElementById('dictbutton').style.display = 'none';
	}
	return 1; // end popup positioning function
}

function doDictionary (language) {
	var txt = "";

	if (window.getSelection) {
		txt = window.getSelection();
	} else if (document.getSelection) {
		txt = document.getSelection();
	} else if (document.selection) {
		txt = document.selection.createRange().text;
	}
	if (txt == '') {
		alert ('To use the dictionary feature, you must select a word on this page with your mouse.');
		return 0;
	}

	var url = 'http://www.ponomar.net/cgi-bin/cudic.cgi?language=' + language + '&query=' + txt;
	window.open (url, 'dictionary', "scrollbars=1, height=300, left=50, top=50, width=450");
}

function doErrorForm() {
	var txt = "";

	if (window.getSelection) {
		txt = window.getSelection();
	} else if (document.getSelection) {
		txt = document.getSelection();
	} else if (document.selection) {
		txt = document.selection.createRange().text;
	}
	if (txt == '') {
		return 0;
	}

	var url = 'http://www.ponomar.net/cgi-bin/maktabah_error.cgi?' +
		'book=' + urlParams['uuid'] + '&chapter=' + urlParams['file'] + '&word=' + txt;
	window.open(url, "mailer", "scrollbars=1, height=600, left=150, top=150, width=500");
}

