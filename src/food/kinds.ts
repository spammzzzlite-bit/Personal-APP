/**
 * The foods the app can draw. The ids are written into the saved file, so never rename or reuse
 * one. Claude picks from them; `words` finds one when you type a food yourself.
 */
export const kinds = [
  { id: 'rice', words: 'rice|idli|sushi|risotto' },
  { id: 'mixed-rice', words: 'biryani|pulao|pilaf|fried rice|khichdi|paella|poha|upma|quinoa|couscous' },
  { id: 'flatbread', words: 'roti|chapati|naan|paratha|flatbread|tortilla|pita|thepla|puri|bhakri' },
  { id: 'bread', words: 'bread|toast|bun|bagel|croissant|pav' },
  { id: 'sandwich', words: 'sandwich|toastie|panini|sub' },
  { id: 'burger', words: 'burger' },
  { id: 'pizza', words: 'pizza' },
  { id: 'pasta', words: 'pasta|spaghetti|macaroni|lasagna|penne' },
  { id: 'noodles', words: 'noodle|ramen|maggi|chow ?mein|pho' },
  { id: 'soup', words: 'soup|broth|rasam' },
  { id: 'curry', words: 'curry|masala|gravy|korma|stew|sabzi|chilli' },
  { id: 'lentils', words: 'dal|daal|lentil|sambar|kadhi' },
  { id: 'beans', words: 'bean|rajma|chickpea|chole|chana|hummus|edamame|sprouts' },
  { id: 'salad', words: 'salad|lettuce|kale|spinach' },
  { id: 'vegetables', words: 'vegetable|veg|broccoli|carrot|peas|cauliflower|gobi|bhindi|okra|corn' },
  { id: 'potato', words: 'potato|aloo' },
  { id: 'fries', words: 'fries|chips|wedges' },
  { id: 'egg', words: 'egg|bhurji' },
  { id: 'boiled-egg', words: 'boiled egg|egg whites?' },
  { id: 'omelette', words: 'omelet|omelette|frittata' },
  { id: 'chicken', words: 'chicken|turkey|wings|drumstick|tandoori' },
  { id: 'meat', words: 'beef|steak|lamb|mutton|pork|ham|bacon|meat|keema' },
  { id: 'fish', words: 'fish|salmon|tuna|cod|mackerel' },
  { id: 'prawns', words: 'prawn|shrimp|seafood' },
  { id: 'cubes', words: 'paneer|tofu|tempeh' },
  { id: 'cheese', words: 'cheese|cheddar|mozzarella' },
  { id: 'yogurt', words: 'yogh?urt|curd|dahi|raita|skyr|shrikhand' },
  { id: 'milk', words: 'milk|lassi|buttermilk|chaas|kefir' },
  { id: 'shake', words: 'shake|smoothie|hot chocolate|whey' },
  { id: 'powder', words: 'protein powder|scoop|creatine' },
  { id: 'coffee', words: 'coffee|latte|cappuccino|espresso' },
  { id: 'tea', words: 'tea|chai|matcha' },
  { id: 'juice', words: 'juice|lemonade|sherbet' },
  { id: 'soda', words: 'coke|cola|soda|pepsi|sprite|fanta|energy drink' },
  { id: 'water', words: 'water' },
  { id: 'beer', words: 'beer|wine|cider|cocktail|whisky' },
  { id: 'banana', words: 'banana' },
  { id: 'apple', words: 'apple|pear|guava' },
  { id: 'citrus', words: 'orange|lemon|lime|grapefruit|mosambi' },
  { id: 'berries', words: 'berry|berries|grapes?|cherr' },
  { id: 'fruit', words: 'fruit|mango|papaya|melon|pineapple|kiwi|peach|dates?' },
  { id: 'avocado', words: 'avocado|guacamole' },
  { id: 'nuts', words: 'nut|almond|cashew|walnut|peanut|pista|seeds?|trail mix|makhana' },
  { id: 'oats', words: 'oat|porridge|muesli|granola|dalia' },
  { id: 'cereal', words: 'cereal|cornflakes' },
  { id: 'pancakes', words: 'pancake|waffle|chilla|uttapam' },
  { id: 'crepe', words: 'dosa|crepe' },
  { id: 'cake', words: 'cake|pastry|pie|brownie|muffin|cheesecake' },
  { id: 'cookie', words: 'cookie|biscuit|cracker|khakhra' },
  { id: 'doughnut', words: 'doughnut|donut|vada' },
  { id: 'chocolate', words: 'chocolate|candy' },
  { id: 'sweets', words: 'laddu|ladoo|gulab|jalebi|barfi|halwa|sweets?|mithai|kheer' },
  { id: 'ice-cream', words: 'ice ?cream|kulfi|gelato' },
  { id: 'bar', words: 'protein bar|granola bar|energy bar|bar' },
  { id: 'butter', words: 'butter|ghee|oil|mayo|margarine' },
  { id: 'sauce', words: 'sauce|ketchup|chutney|pickle|jam|honey|dip' },
  { id: 'fried-snack', words: 'samosa|pakora|nugget|kachori|cutlet|bhajiya|snack' },
  { id: 'dumplings', words: 'dumpling|momo|gyoza|dhokla' },
  { id: 'wrap', words: 'wrap|burrito|kathi|frankie|shawarma|taco|spring roll' },
  { id: 'skewer', words: 'kebab|kabab|skewer|tikka|satay' },
  { id: 'sausage', words: 'sausage|hot ?dog|salami' },
  { id: 'other', words: '' },
] as const

export type Kind = (typeof kinds)[number]['id']
export const isKind = (id: unknown): id is Kind => kinds.some((k) => k.id === id)

/** The drawing for a food you typed: the longest word that fits, so "protein shake" is a shake. */
export function kindOf(name: string): Kind {
  let best: { id: Kind; length: number } = { id: 'other', length: 0 }
  for (const { id, words } of kinds) {
    if (!words) continue
    for (const found of name.matchAll(new RegExp(`\\b(?:${words})`, 'gi'))) {
      if (found[0].length > best.length) best = { id, length: found[0].length }
    }
  }
  return best.id
}
