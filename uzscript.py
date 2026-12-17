"""Uzbek scripts for PDFs: the same rules as web/uzscript.js (2026 Latin under Law OʻRQ-1184, and Cyrillic).

convert(text, 'uz') turns 1995-Latin Uzbek into the 2026 Latin alphabet (Oʻ→Ö, Gʻ→Ğ, Sh→Ş, Ch→Ç);
convert(text, 'uzc') into Cyrillic. Brand names, acronyms, codes and links are kept.
"""
import re

APOS = "[‘ʻ'`]"
KEEP = re.compile(r"^(?:OpenStreetMap|Open-Meteo|CAMS|ACAG|WorldPop|GHSL|Giga|Landsat|Sentinel(?:-2)?|MODIS|ERA5(?:-Land)?|CHIRPS|TerraClimate|CMIP6|MERRA-2|SOATO|SIAT|GitHub|Railway|Leaflet|Esri|Excel|CSV|PDF|JSON|GeoJSON|SHA-256|CC|BY|MIT|UN|WPP|WHO|ISO|IMRS|SSP\d|PQ-\d+|OSM|Geofabrik|pdlpad|Copernicus|JRC|NASA|ESA|UzDaily|lex\.uz|stat\.uz)$")
UZ_ACR = {'BMT', 'BRM', 'JMT', 'XMT', 'JSST', 'MDH', 'AQSH', 'QVP', 'SVP', 'XVF', 'KB', 'MB', 'GB', 'MTT', 'DMTT', 'FHDYO', 'YaIM', 'YIM'}
CYR_WORDS = {'yanvar': 'январь', 'fevral': 'февраль', 'iyun': 'июнь', 'iyul': 'июль', 'sentabr': 'сентябрь', 'oktabr': 'октябрь',
             'noyabr': 'ноябрь', 'dekabr': 'декабрь', 'aprel': 'апрель', 'avgust': 'август', 'sentyabr': 'сентябрь', 'oktyabr': 'октябрь',
             'sement': 'цемент', 'sex': 'цех', 'sentr': 'центр', 'litsenziya': 'лицензия', 'konsepsiya': 'концепция', 'funksiya': 'функция',
             'funksiyalar': 'функциялар', 'kompyuter': 'компьютер', 'rayon': 'район', 'aksiya': 'акция', 'stansiya': 'станция',
             'stansiyalar': 'станциялар', 'reanaliz': 'реанализ', 'ekspert': 'эксперт', 'element': 'элемент', 'kilometr': 'километр',
             'metr': 'метр', 'santimetr': 'сантиметр', 'dollar': 'доллар', 'internet': 'интернет', 'onlayn': 'онлайн', 'modul': 'модуль',
             'modullar': 'модуллар', 'signal': 'сигнал', 'signallar': 'сигналлар'}
LATIN_NAMES = {'Shukurov', 'Shukurova'}
LAT = dict(zip('abdefghijklmnopqrstuvxyzcw', 'абдефгҳижклмнопқрстувхйзсв'))
WORD = re.compile(r"[A-Za-zʻ‘'`’ʼ]+(?:-[A-Za-zʻ‘'`’ʼ]+)*")


def _all_upper(w):
    return len(w) > 1 and w == w.upper() and re.search('[A-Z]', w)


def _keep(w):
    return bool(KEEP.match(w) or re.search(r'://|^www\.|@|\.(?:uz|org|com|net|io|py|csv|json|md)\b', w)
                or re.match(r'^/?(?:research|web|assets|api|download)/', w))


def new_latin(w):
    w = re.sub('([OoGg])' + APOS, lambda m: {'O': 'Ö', 'o': 'ö', 'G': 'Ğ', 'g': 'ğ'}[m.group(1)], w)
    return w.replace('SH', 'Ş').replace('Sh', 'Ş').replace('sh', 'ş').replace('CH', 'Ç').replace('Ch', 'Ç').replace('ch', 'ç')


def cyr_word(w):
    lower = w.lower()
    up = w[:1] != lower[:1]
    caps = _all_upper(w)
    if lower in CYR_WORDS:
        c = CYR_WORDS[lower]
        return c.upper() if caps else (c[:1].upper() + c[1:] if up else c)
    s = re.sub('^budjet', 'byudjet', lower)  # Cyrillic spelling is бюджет
    s = re.sub('o' + APOS, 'ў', s)
    s = re.sub('g' + APOS, 'ғ', s)
    s = re.sub('[’ʼ]', 'ъ', s)
    for a, b in (('sh', 'ш'), ('ch', 'ч'), ('yo', 'ё'), ('yu', 'ю'), ('ya', 'я')):
        s = s.replace(a, b)
    s = re.sub('^ye', 'е', s)
    s = re.sub('([aoueiаоуиеўэё])ye', r'\1е', s)  # the vowel before may still be Latin here
    s = re.sub('^e', 'э', s)
    s = re.sub('([aoueiаоуиеўэё])e', r'\1э', s)
    s = ''.join(LAT.get(ch, ch) for ch in s)
    return s.upper() if caps else (s[:1].upper() + s[1:] if up else s)


def convert(text, mode):
    if not text or mode not in ('uz', 'uzc') or not re.search('[A-Za-z]', text):
        return text
    if 'Ochiq Mahalla' in text:  # the project's name stays as registered
        return 'Ochiq Mahalla'.join(convert(x, mode) for x in text.split('Ochiq Mahalla'))

    def token(m):
        tok = m.group(0)
        if _keep(re.sub(r'^[(“"«]+|[)”"».,;:!?]+$', '', tok)):
            return tok

        def word(mw):
            w = mw.group(0)
            if _keep(w) or (_all_upper(w) and w not in UZ_ACR and not re.search("[‘ʻ'`]", w)):
                return w
            if mode == 'uz' and w in LATIN_NAMES:  # personal names keep their passport spelling
                return w
            sfx = re.match(r"^(.+?)([’ʼ'])([a-z‘ʻ]*)$", w)  # OpenStreetMap’da: the name stays, the suffix converts
            if sfx and _keep(sfx.group(1)):
                return sfx.group(1) + sfx.group(2) + (new_latin(sfx.group(3)) if mode == 'uz' else cyr_word(sfx.group(3)))
            return new_latin(w) if mode == 'uz' else '-'.join(cyr_word(p) for p in w.split('-'))
        return WORD.sub(word, tok)
    return re.sub(r'\S+', token, text)
