import unittest
from prepare_benchmarks import classify


class AwardTypes(unittest.TestCase):
    def test_category_and_description(self):
        self.assertEqual(classify('schools', "Ta’mirlash va qoʻshimcha bino"), 'expand')
        self.assertEqual(classify('schools', "Мактабни таъмирлаш"), 'repair')
        self.assertIsNone(classify('schools', "Devor bilan o‘rash"))
        self.assertIsNone(classify('roads', "Asfaltlash"))
        self.assertEqual(classify('roads', "Пиёдалар йўлакчаси"), 'walk')
        self.assertIsNone(classify('health', "Uskuna xarid qilish"))
        self.assertEqual(classify('health', "Бинони таъмирлаш"), 'health')
        self.assertEqual(classify('lighting', "Ko‘cha chiroqlari"), 'light')
        self.assertEqual(classify('water', "Ичимлик суви"), 'water')
        self.assertEqual(classify('landscaping', "Daraxt ekish"), 'green')
