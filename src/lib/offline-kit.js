/* Offline kit: the three prayer sounds and the tafsir, kept on the device.

   The app streams the reminder, the adhan and the dua from archive.org, and asks
   api.quran.com for one ayah's tafsir at a time. This script stores those files the
   first time and hands the stored copies back when the network is gone. It never
   fakes a missing copy: if something is not stored, the app's own behaviour stands. */
(function () {
    var SOUNDS = [
        'https://archive.org/download/eqtrabt_elsalat_2_202508/eqtrabt_elsalat_2.mp3',
        'https://archive.org/download/Athan_Mawsoa_mp3/025.mp3',
        'https://archive.org/download/Athan_Mawsoa_mp3/026.mp3',
        'https://archive.org/download/Athan_Mawsoa_mp3/027.mp3',
        'https://archive.org/download/Athan_Mawsoa_mp3/028.mp3',
        'https://archive.org/download/by_hassan_cha3raoui/sharawy_doaa_24.mp3'
    ];
    var TAFSIR = 'https://api.alquran.cloud/v1/quran/ar.muyassar';
    var CACHE = 'deen-audio-offline-v1';
    var DB = 'deen-offline';
    var STORE = 'kv';

    /* ---------- storage ---------- */
    function db() {
        return new Promise(function (resolve, reject) {
            var open = indexedDB.open(DB, 1);
            open.onupgradeneeded = function () {
                open.result.createObjectStore(STORE);
            };
            open.onsuccess = function () {
                resolve(open.result);
            };
            open.onerror = function () {
                reject(open.error);
            };
        });
    }
    function put(key, value) {
        return db().then(function (d) {
            return new Promise(function (resolve, reject) {
                var tx = d.transaction(STORE, 'readwrite');
                tx.objectStore(STORE).put(value, key);
                tx.oncomplete = resolve;
                tx.onerror = function () {
                    reject(tx.error);
                };
            });
        });
    }
    function get(key) {
        return db().then(function (d) {
            return new Promise(function (resolve, reject) {
                var tx = d.transaction(STORE, 'readonly');
                var req = tx.objectStore(STORE).get(key);
                req.onsuccess = function () {
                    resolve(req.result);
                };
                req.onerror = function () {
                    reject(req.error);
                };
            });
        });
    }

    /* ---------- sounds ---------- */
    var blobs = {};
    function cached(url) {
        if (blobs[url]) return Promise.resolve(blobs[url]);
        if (!('caches' in window)) return Promise.resolve(null);
        return caches.open(CACHE).then(function (cache) {
            return cache.match(url).then(function (hit) {
                if (!hit) return null;
                return hit.blob().then(function (blob) {
                    blobs[url] = URL.createObjectURL(blob);
                    return blobs[url];
                });
            });
        });
    }
    function keep(url) {
        return caches.open(CACHE).then(function (cache) {
            function once() {
                return fetch(url, { mode: 'cors' })
                    .then(function (response) {
                        if (!response.ok) throw new Error('bad response');
                        return cache.put(url, response.clone()).then(function () {
                            return true;
                        });
                    });
            }
            return cache.match(url).then(function (hit) {
                if (hit) return true;
                return once().catch(function () {
                    return new Promise(function (resolve) {
                        setTimeout(resolve, 1500);
                    }).then(once).catch(function (error) {
                        console.warn('deen-offline: could not store', url, String(error));
                        return false;
                    });
                });
            });
        });
    }

    function known(url) {
        return SOUNDS.indexOf(String(url).split('#')[0]) !== -1;
    }
    var nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
        var self = this;
        var current = nativeSrc.get.call(this) || '';
        if (!known(current)) return nativePlay.call(this);
        if (blobs[current]) return nativePlay.call(this);
        return cached(current.split('#')[0])
            .then(function (blobUrl) {
                if (blobUrl) nativeSrc.set.call(self, blobUrl + (current.indexOf('#') === -1 ? '' : current.slice(current.indexOf('#'))));
                return nativePlay.call(self);
            })
            .catch(function () {
                return nativePlay.call(self);
            });
    };

    var nativeSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
        configurable: true,
        get: function () {
            return nativeSrc.get.call(this);
        },
        set: function (value) {
            var stored = blobs[String(value)];
            nativeSrc.set.call(this, stored || value);
        }
    });

    /* ---------- tafsir ---------- */
    var tafsir = null;
    function tafsirText(s, a) {
        if (!tafsir) return null;
        var surah = tafsir[s];
        return surah && surah[a] ? surah[a] : null;
    }
    function loadTafsir() {
        return get('tafsir').then(function (stored) {
            if (stored) {
                tafsir = stored;
                return true;
            }
            return fetch(TAFSIR)
                .then(function (response) {
                    if (!response.ok) throw new Error('tafsir');
                    return response.json();
                })
                .then(function (data) {
                    var map = {};
                    (data.data.surahs || []).forEach(function (surah) {
                        var ayahs = {};
                        (surah.ayahs || []).forEach(function (ayah) {
                            ayahs[ayah.numberInSurah] = String(ayah.text || '');
                        });
                        map[surah.number] = ayahs;
                    });
                    tafsir = map;
                    return put('tafsir', map).then(function () {
                        return true;
                    });
                })
                .catch(function () {
                    return false;
                });
        });
    }

    var nativeFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        var quranCom = url.match(/api\.quran\.com\/api\/v4\/tafsirs\/16\/by_ayah\/(\d+):(\d+)/);
        var cloud = url.match(/api\.alquran\.cloud\/v1\/ayah\/(\d+):(\d+)\/ar\.muyassar/);
        var match = quranCom || cloud;
        if (!match) return nativeFetch(input, init);
        var text = tafsirText(Number(match[1]), Number(match[2]));
        if (!text) {
            return nativeFetch(input, init).then(function (response) {
                if (!response.ok) return response;
                return response
                    .clone()
                    .json()
                    .then(function (data) {
                        var got = quranCom ? data && data.tafsir && data.tafsir.text : data && data.data && data.data.text;
                        var clean = String(got || '')
                            .replace(/<[^>]*>/g, ' ')
                            .replace(/\s+/g, ' ')
                            .trim();
                        if (clean.length > 10) {
                            tafsir = tafsir || {};
                            tafsir[Number(match[1])] = tafsir[Number(match[1])] || {};
                            tafsir[Number(match[1])][Number(match[2])] = clean;
                            put('tafsir', tafsir).catch(function () {});
                        }
                        return response;
                    })
                    .catch(function () {
                        return response;
                    });
            });
        }
        var body = quranCom
            ? { tafsir: { text: text, verses: (function () { var v = {}; v[match[1] + ':' + match[2]] = 1; return v; })() } }
            : { data: { text: text } };
        return Promise.resolve(
            new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
        );
    };

    /* ---------- status panel ---------- */
    function mb(bytes) {
        return (bytes / 1048576).toFixed(1);
    }
    /* The panel is a plain block that lives in the Quran screen, under the chips.
       Nothing of this kit floats over the page any more. */
    function panel(host) {
        var existing = document.getElementById('deen-offline');
        if (existing) {
            if (host && existing.parentNode !== host) host.appendChild(existing);
            return existing;
        }
        var box = document.createElement('div');
        box.id = 'deen-offline';
        box.setAttribute('dir', 'rtl');
        box.style.cssText =
            'background:transparent;border:0;padding:2px 0 0;' +
            'font:14px/1.7 -apple-system,"SF Arabic","Geeza Pro",system-ui,sans-serif;color:#251f21;display:none';
        box.innerHTML =
            '<p data-sounds style="margin:8px 0 4px;color:#585254"></p>' +
            '<p data-tafsir style="margin:0 0 8px;color:#585254"></p>' +
            '<button type="button" data-save style="width:100%;min-height:44px;border:1px solid #2f6b5e;border-radius:10px;' +
            'background:#eaf2ef;color:#2f6b5e;font:inherit;font-weight:600;cursor:pointer"></button>';
        if (host) host.appendChild(box);
        else return null;

        box.querySelector('[data-save]').addEventListener('click', function () {
            var save = box.querySelector('[data-save]');
            save.disabled = true;
            save.textContent = 'بينزّل…';
            loadTafsir().then(function () {
                save.disabled = false;
                refresh();
            });
        });
        return box;
    }

    function refresh() {
        var box = document.getElementById('deen-offline');
        var state = { have: 0, total: SOUNDS.length, bytes: 0, ayahs: 0, stored: false };
        var paint = function () {
            var text = state.stored
                ? 'التفسير كله على التليفون (' + state.ayahs + ' آية)، والأصوات ' + (state.have === state.total ? 'متخزّنة' : state.have + ' من ' + state.total) + '.'
                : 'نزّل التفسير والأصوات مرة واحدة، وتشتغل بعدها من غير نت.';
            var rows = document.querySelectorAll('[data-offline-summary]');
            for (var i = 0; i < rows.length; i += 1) rows[i].textContent = text;
            if (!box) return;
            var sounds = box.querySelector('[data-sounds]');
            var line = box.querySelector('[data-tafsir]');
            var save = box.querySelector('[data-save]');
            if (sounds) {
                sounds.textContent =
                    state.have === state.total
                        ? 'أصوات التذكير والأذان والدعاء: متخزّنة (' + mb(state.bytes) + ' ميجا).'
                        : 'أصوات التذكير والأذان والدعاء: ' + state.have + ' من ' + state.total + ' متخزّنة.';
            }
            if (line) {
                line.textContent = state.stored
                    ? 'التفسير: كامل على التليفون (' + state.ayahs + ' آية).'
                    : 'التفسير: بيتنزّل مرة واحدة (٣ ميجا) ويشتغل بعدها من غير نت.';
            }
            if (save) {
                save.textContent = state.stored ? 'التفسير متخزّن ✓' : 'نزّل التفسير كله';
                save.disabled = state.stored;
            }
        };
        caches
            .open(CACHE)
            .then(function (cache) {
                return Promise.all(
                    SOUNDS.map(function (url) {
                        return cache.match(url).then(function (hit) {
                            if (!hit) return null;
                            return hit.blob().then(function (blob) {
                                return blob.size;
                            });
                        });
                    })
                ).then(function (hits) {
                    state.have = hits.filter(function (h) {
                        return h !== null;
                    }).length;
                    state.bytes = hits.reduce(function (sum, h) {
                        return sum + (h || 0);
                    }, 0);
                    paint();
                });
            })
            .catch(function () {});
        get('tafsir')
            .then(function (stored) {
                state.stored = !!stored;
                if (stored) {
                    Object.keys(stored).forEach(function (s) {
                        state.ayahs += Object.keys(stored[s]).length;
                    });
                }
                paint();
            })
            .catch(function () {
                paint();
            });
    }

    function prefetch() {
        var queue = SOUNDS.slice();
        (function next() {
            var url = queue.shift();
            if (!url) {
                refresh();
                return;
            }
            keep(url)
                .then(function () {
                    return cached(url);
                })
                .then(function () {
                    refresh();
                    next();
                });
        })();
    }

    window.deenOfflineKit = {
        toggle: function (host) {
            var box = panel(host);
            if (!box) return;
            box.style.display = box.style.display === 'block' ? 'none' : 'block';
            refresh();
        },
        refresh: refresh,
    };

    function start() {
        /* what is already stored is mapped first, so an offline start can play it
           before anything touches the network */
        Promise.all(
            SOUNDS.map(function (url) {
                return cached(url).catch(function () {
                    return null;
                });
            })
        ).then(function () {
            refresh();
            prefetch();
        });
        get('tafsir')
            .then(function (stored) {
                tafsir = stored || null;
            })
            .catch(function () {})
            .then(refresh);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
