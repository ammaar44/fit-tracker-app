// Big offline food menu grouped by cuisine. [name, unit, kcal, protein g, carbs g, fat g] for ONE unit.
// Values are average estimates. Anything missing can be found with the AI search.
const RAW = {
  "South Indian": [
    ["Idli", "piece", 39, 1, 8, 0], ["Plain Dosa", "piece", 133, 3, 21, 4], ["Masala Dosa", "piece", 220, 5, 28, 10], ["Rava Dosa", "piece", 170, 4, 24, 7], ["Set Dosa", "piece", 90, 2, 15, 2],
    ["Medu Vada", "piece", 97, 3, 10, 5], ["Pongal", "bowl", 250, 6, 40, 8], ["Upma", "bowl", 230, 5, 35, 8], ["Uttapam", "piece", 180, 4, 26, 6], ["Appam", "piece", 120, 2, 22, 2],
    ["Idiyappam", "piece", 100, 2, 22, 0], ["Puttu", "piece", 130, 3, 27, 1], ["Sambar Rice", "plate", 350, 9, 65, 6], ["Rasam Rice", "plate", 300, 6, 58, 5], ["Curd Rice", "bowl", 250, 6, 40, 6],
    ["Lemon Rice", "plate", 320, 5, 55, 9], ["Tamarind Rice", "plate", 340, 5, 58, 10], ["Coconut Rice", "plate", 360, 5, 56, 12], ["Bisi Bele Bath", "plate", 380, 9, 60, 10], ["Veg Meals", "plate", 550, 12, 90, 14],
    ["Chicken Chettinad", "bowl", 280, 24, 8, 17], ["Fish Curry (Kerala)", "bowl", 200, 22, 6, 10], ["Fish Fry", "piece", 180, 20, 5, 9], ["Avial", "bowl", 150, 3, 12, 10], ["Sambar", "bowl", 110, 5, 16, 3],
    ["Coconut Chutney", "2 tbsp", 60, 1, 3, 5], ["Kerala Parotta", "piece", 260, 5, 36, 10], ["Mysore Pak", "piece", 190, 2, 18, 12], ["Payasam", "bowl", 220, 5, 34, 7], ["Filter Coffee", "cup", 60, 2, 8, 2],
  ],
  "North Indian": [
    ["Roti / Chapati", "piece", 104, 3, 18, 3], ["Butter Naan", "piece", 260, 7, 42, 7], ["Plain Paratha", "piece", 200, 4, 28, 8], ["Aloo Paratha", "piece", 290, 6, 40, 11], ["Paneer Paratha", "piece", 320, 10, 36, 14],
    ["Puri", "piece", 100, 2, 12, 5], ["Chole Bhature", "plate", 650, 17, 80, 28], ["Rajma Chawal", "plate", 480, 15, 80, 10], ["Dal Tadka", "bowl", 180, 9, 24, 5], ["Dal Makhani", "bowl", 280, 11, 26, 15],
    ["Paneer Butter Masala", "bowl", 380, 15, 14, 29], ["Palak Paneer", "bowl", 290, 15, 10, 21], ["Kadai Paneer", "bowl", 330, 16, 12, 24], ["Aloo Gobi", "bowl", 170, 4, 20, 8], ["Baingan Bharta", "bowl", 150, 3, 14, 9],
    ["Mix Veg Curry", "bowl", 160, 4, 18, 8], ["Butter Chicken", "bowl", 400, 28, 12, 27], ["Chicken Curry", "bowl", 290, 26, 8, 17], ["Mutton Rogan Josh", "bowl", 360, 28, 8, 24], ["Tandoori Chicken", "piece", 200, 25, 3, 10],
    ["Chicken Tikka", "4 pieces", 220, 28, 4, 10], ["Seekh Kebab", "piece", 140, 10, 3, 10], ["Paneer Tikka", "4 pieces", 260, 16, 6, 19], ["Jeera Rice", "plate", 260, 5, 50, 5], ["Plain Rice", "bowl", 200, 4, 44, 0],
    ["Veg Biryani", "plate", 420, 9, 70, 12], ["Lassi (sweet)", "glass", 220, 7, 34, 6], ["Chaas (buttermilk)", "glass", 40, 2, 4, 1], ["Gulab Jamun", "piece", 150, 2, 22, 6], ["Jalebi", "piece", 150, 1, 28, 5],
    ["Kheer", "bowl", 240, 6, 38, 7], ["Gajar Halwa", "bowl", 300, 5, 40, 14],
  ],
  "Biryani & Rice": [
    ["Chicken Biryani", "plate", 550, 28, 65, 18], ["Mutton Biryani", "plate", 620, 30, 62, 25], ["Egg Biryani", "plate", 480, 18, 64, 16], ["Hyderabadi Dum Biryani", "plate", 580, 27, 66, 20], ["Prawn Biryani", "plate", 500, 24, 64, 15],
    ["Veg Pulao", "plate", 330, 7, 58, 8], ["Fried Rice (veg)", "plate", 380, 8, 60, 11], ["Egg Fried Rice", "plate", 420, 14, 60, 14], ["Chicken Fried Rice", "plate", 460, 22, 58, 14], ["Khichdi", "bowl", 260, 9, 42, 6],
    ["Raita", "bowl", 70, 3, 6, 3],
  ],
  "Street Food & Snacks": [
    ["Samosa", "piece", 260, 4, 28, 15], ["Pav Bhaji", "plate", 480, 11, 65, 19], ["Vada Pav", "piece", 290, 6, 38, 12], ["Pani Puri", "6 pieces", 180, 3, 30, 5], ["Bhel Puri", "plate", 250, 6, 42, 7],
    ["Sev Puri", "plate", 300, 6, 38, 14], ["Dahi Puri", "plate", 280, 7, 38, 11], ["Aloo Tikki", "piece", 150, 3, 20, 6], ["Pakora / Bhajji", "4 pieces", 200, 4, 18, 12], ["Kachori", "piece", 230, 4, 24, 13],
    ["Dhokla", "piece", 60, 2, 10, 1], ["Poha", "bowl", 250, 5, 42, 7], ["Misal Pav", "plate", 450, 14, 58, 18], ["Egg Roll (street)", "piece", 380, 14, 40, 18], ["Kathi Roll (chicken)", "piece", 420, 22, 42, 18],
    ["Maggi Noodles", "pack", 350, 8, 48, 14], ["Momos (veg, steamed)", "6 pieces", 210, 6, 36, 4], ["Momos (chicken, steamed)", "6 pieces", 250, 15, 32, 6], ["Chicken 65", "6 pieces", 300, 22, 12, 18], ["Gobi Manchurian", "plate", 320, 6, 38, 16],
    ["Roasted Peanuts", "handful", 170, 7, 5, 14], ["Makhana (roasted)", "bowl", 100, 3, 20, 1], ["Murukku", "piece", 70, 1, 9, 3], ["Banana Chips", "handful", 150, 1, 16, 10], ["Sundal (chickpea)", "bowl", 180, 9, 28, 4],
  ],
  "Chinese": [
    ["Veg Hakka Noodles", "plate", 420, 9, 66, 13], ["Chicken Hakka Noodles", "plate", 480, 22, 62, 15], ["Schezwan Fried Rice", "plate", 480, 10, 70, 16], ["Chilli Chicken (dry)", "plate", 360, 26, 14, 21], ["Chilli Paneer (dry)", "plate", 380, 16, 16, 28],
    ["Manchow Soup", "bowl", 120, 4, 14, 5], ["Hot & Sour Soup", "bowl", 90, 5, 10, 3], ["Sweet Corn Soup", "bowl", 110, 3, 20, 2], ["Spring Roll (veg)", "piece", 150, 3, 18, 7], ["Dim Sum (chicken)", "4 pieces", 180, 12, 20, 6],
    ["Kung Pao Chicken", "bowl", 340, 28, 14, 18], ["Sweet & Sour Chicken", "bowl", 380, 22, 40, 14], ["Szechuan Chicken", "bowl", 330, 26, 14, 18], ["Chicken Manchurian", "plate", 350, 22, 24, 18], ["Veg Manchurian", "plate", 300, 6, 34, 15],
    ["Wonton Soup", "bowl", 180, 10, 20, 6], ["Peking Duck", "serving", 340, 20, 10, 24],
  ],
  "Italian": [
    ["Margherita Pizza", "slice", 270, 12, 33, 10], ["Pepperoni Pizza", "slice", 310, 13, 34, 14], ["Veggie Pizza", "slice", 250, 10, 32, 9], ["Chicken Pizza", "slice", 290, 15, 32, 11], ["Spaghetti Bolognese", "plate", 520, 26, 66, 16],
    ["Penne Arrabbiata", "plate", 430, 13, 72, 10], ["Pasta Alfredo", "plate", 620, 20, 62, 32], ["Pasta Pesto", "plate", 540, 16, 62, 25], ["Mac & Cheese", "bowl", 480, 18, 52, 22], ["Lasagna", "slice", 410, 22, 36, 20],
    ["Garlic Bread", "2 slices", 200, 5, 26, 9], ["Risotto (mushroom)", "bowl", 380, 9, 58, 12], ["Bruschetta", "piece", 90, 2, 12, 4], ["Caesar Salad", "bowl", 330, 11, 14, 26], ["Tiramisu", "slice", 400, 6, 40, 24],
    ["Gelato", "scoop", 160, 3, 22, 7], ["Minestrone Soup", "bowl", 150, 6, 22, 4],
  ],
  "Mexican": [
    ["Veg Burrito", "piece", 480, 14, 70, 15], ["Chicken Burrito", "piece", 560, 30, 62, 18], ["Chicken Taco", "piece", 210, 14, 18, 9], ["Veg Taco", "piece", 180, 6, 22, 8], ["Nachos with cheese", "plate", 550, 13, 55, 31],
    ["Quesadilla (cheese)", "piece", 430, 18, 34, 24], ["Quesadilla (chicken)", "piece", 480, 28, 34, 24], ["Guacamole", "3 tbsp", 110, 1, 6, 10], ["Burrito Bowl (chicken)", "bowl", 600, 36, 68, 18], ["Enchilada", "piece", 300, 14, 28, 14],
    ["Fajita (chicken)", "plate", 420, 32, 28, 20], ["Refried Beans", "bowl", 220, 12, 32, 5], ["Churros", "piece", 120, 1, 16, 6],
  ],
  "Arabic & Middle Eastern": [
    ["Shawarma (chicken wrap)", "piece", 520, 30, 45, 24], ["Falafel", "piece", 60, 2, 6, 3], ["Falafel Wrap", "piece", 480, 15, 58, 20], ["Hummus", "3 tbsp", 120, 4, 10, 7], ["Pita Bread", "piece", 165, 5, 33, 1],
    ["Mutton Mandi", "plate", 700, 38, 75, 26], ["Chicken Mandi", "plate", 620, 34, 72, 20], ["Al Faham Chicken", "half", 450, 40, 4, 30], ["Shish Tawook", "4 pieces", 280, 34, 6, 13], ["Kebab Platter", "plate", 620, 38, 38, 32],
    ["Tabbouleh", "bowl", 120, 3, 14, 7], ["Baba Ganoush", "3 tbsp", 90, 2, 8, 6], ["Baklava", "piece", 230, 3, 26, 13], ["Kunafa", "piece", 330, 6, 38, 17], ["Khubz", "piece", 140, 4, 28, 1],
  ],
  "Continental & Fast Food": [
    ["Veg Burger", "piece", 380, 11, 50, 15], ["Chicken Burger", "piece", 480, 24, 44, 22], ["Cheeseburger", "piece", 540, 28, 42, 28], ["French Fries", "medium", 380, 4, 48, 19], ["Chicken Nuggets", "6 pieces", 270, 14, 16, 17],
    ["Fried Chicken", "piece", 320, 24, 10, 20], ["Hot Dog", "piece", 300, 11, 24, 17], ["Club Sandwich", "piece", 480, 24, 42, 22], ["Veg Sandwich", "piece", 250, 8, 36, 8], ["Grilled Cheese Sandwich", "piece", 370, 14, 30, 21],
    ["Egg Sandwich", "piece", 320, 15, 30, 15], ["Subway 6\" Veg Delite", "piece", 230, 9, 44, 3], ["Subway 6\" Chicken Teriyaki", "piece", 370, 26, 56, 5], ["Grilled Chicken Breast", "piece", 165, 31, 0, 4], ["Steak (sirloin)", "piece", 270, 30, 0, 16],
    ["Fish & Chips", "plate", 740, 30, 70, 38], ["Mashed Potato", "bowl", 210, 4, 30, 9], ["Coleslaw", "bowl", 150, 1, 14, 10], ["Pancakes", "stack of 3", 350, 9, 55, 10], ["Waffle", "piece", 220, 6, 30, 9],
  ],
  "Japanese & Korean": [
    ["Sushi Roll (veg)", "6 pieces", 250, 6, 48, 3], ["Salmon Nigiri", "piece", 60, 4, 8, 1], ["California Roll", "6 pieces", 260, 9, 38, 7], ["Ramen (chicken)", "bowl", 520, 24, 66, 16], ["Miso Soup", "bowl", 40, 3, 5, 1],
    ["Chicken Teriyaki", "plate", 480, 32, 52, 14], ["Tempura (veg)", "plate", 330, 5, 36, 18], ["Gyoza", "5 pieces", 230, 9, 26, 9], ["Bibimbap", "bowl", 560, 20, 82, 15], ["Kimchi", "serving", 20, 1, 4, 0],
    ["Korean Fried Chicken", "6 pieces", 420, 26, 24, 24], ["Tteokbokki", "bowl", 380, 7, 80, 4], ["Udon Noodles", "bowl", 400, 10, 80, 3],
  ],
  "Thai & Southeast Asian": [
    ["Pad Thai", "plate", 560, 20, 74, 20], ["Thai Green Curry (chicken)", "bowl", 380, 24, 12, 26], ["Thai Red Curry (veg)", "bowl", 300, 6, 18, 22], ["Tom Yum Soup", "bowl", 110, 10, 8, 4], ["Tom Kha Soup", "bowl", 250, 12, 8, 20],
    ["Satay Chicken", "4 sticks", 240, 24, 8, 12], ["Nasi Goreng", "plate", 520, 18, 70, 18], ["Laksa", "bowl", 590, 22, 60, 30], ["Pho (beef)", "bowl", 420, 28, 52, 8], ["Spring Rolls (fresh)", "piece", 80, 3, 14, 1],
    ["Mango Sticky Rice", "bowl", 400, 5, 80, 8],
  ],
  "Mediterranean & Healthy": [
    ["Greek Salad", "bowl", 220, 6, 12, 17], ["Chicken Salad", "bowl", 280, 28, 10, 14], ["Paneer Salad", "bowl", 300, 16, 12, 21], ["Sprouts Salad", "bowl", 150, 10, 24, 2], ["Oats (with milk)", "bowl", 220, 10, 34, 6],
    ["Overnight Oats", "jar", 320, 12, 48, 9], ["Muesli with milk", "bowl", 300, 10, 50, 7], ["Smoothie Bowl", "bowl", 340, 8, 62, 8], ["Protein Shake (whey)", "scoop", 120, 24, 3, 2], ["Avocado Toast", "slice", 250, 6, 26, 14],
    ["Quinoa Bowl", "bowl", 340, 12, 52, 9], ["Boiled Eggs", "piece", 78, 6, 1, 5], ["Egg Omelette (2 eggs)", "plate", 190, 13, 1, 15], ["Egg Bhurji", "plate", 230, 14, 5, 17], ["Scrambled Eggs (2)", "plate", 200, 13, 2, 15],
    ["Grilled Fish", "piece", 200, 28, 0, 9], ["Grilled Paneer", "100 g", 265, 18, 4, 20], ["Tofu Stir Fry", "bowl", 220, 16, 12, 12], ["Chana Salad", "bowl", 220, 11, 32, 5], ["Peanut Butter Toast", "slice", 230, 9, 22, 13],
  ],
  "Fruits & Dry Fruits": [
    ["Banana", "piece", 105, 1, 27, 0], ["Apple", "piece", 95, 0, 25, 0], ["Orange", "piece", 62, 1, 15, 0], ["Mango", "piece", 200, 3, 50, 1], ["Papaya", "bowl", 60, 1, 15, 0],
    ["Watermelon", "bowl", 50, 1, 11, 0], ["Grapes", "handful", 70, 1, 18, 0], ["Pomegranate", "bowl", 140, 3, 32, 2], ["Guava", "piece", 68, 3, 14, 1], ["Pineapple", "bowl", 80, 1, 21, 0],
    ["Almonds", "10 pieces", 70, 3, 3, 6], ["Cashews", "10 pieces", 90, 3, 5, 7], ["Walnuts", "5 halves", 90, 2, 2, 9], ["Dates", "piece", 25, 0, 7, 0], ["Raisins", "tbsp", 30, 0, 8, 0],
  ],
  "Drinks": [
    ["Tea with milk & sugar", "cup", 70, 2, 11, 2], ["Black Coffee", "cup", 5, 0, 1, 0], ["Cappuccino", "cup", 120, 6, 10, 6], ["Cafe Latte", "cup", 190, 10, 18, 7], ["Cold Coffee", "glass", 220, 6, 34, 7],
    ["Milk (full fat)", "glass", 150, 8, 12, 8], ["Milk (toned)", "glass", 120, 8, 12, 4], ["Badam Milk", "glass", 220, 8, 28, 8], ["Coconut Water", "glass", 45, 2, 9, 0], ["Fresh Orange Juice", "glass", 110, 2, 26, 0],
    ["Sugarcane Juice", "glass", 180, 0, 45, 0], ["Lemon Juice (sweet)", "glass", 90, 0, 23, 0], ["Mango Shake", "glass", 280, 7, 48, 7], ["Banana Shake", "glass", 250, 8, 42, 6], ["Cola", "can", 140, 0, 35, 0],
    ["Energy Drink", "can", 110, 0, 28, 0], ["Beer", "bottle", 150, 1, 13, 0], ["Whisky / Spirit", "30 ml", 70, 0, 0, 0], ["Wine", "glass", 125, 0, 4, 0], ["Green Tea", "cup", 2, 0, 0, 0],
  ],
  "Desserts & Sweets": [
    ["Ice Cream", "scoop", 140, 2, 17, 7], ["Chocolate Cake", "slice", 380, 5, 52, 18], ["Brownie", "piece", 250, 3, 32, 13], ["Donut", "piece", 270, 3, 31, 15], ["Cupcake", "piece", 240, 2, 34, 11],
    ["Cheesecake", "slice", 400, 7, 32, 28], ["Rasgulla", "piece", 110, 3, 24, 1], ["Rasmalai", "piece", 180, 5, 20, 9], ["Laddu (besan)", "piece", 190, 3, 22, 10], ["Barfi", "piece", 150, 3, 20, 7],
    ["Peda", "piece", 90, 2, 14, 3], ["Soan Papdi", "piece", 130, 2, 16, 7], ["Dark Chocolate", "2 squares", 90, 1, 8, 6], ["Milk Chocolate bar", "bar", 230, 3, 26, 13], ["Kulfi", "piece", 200, 5, 22, 10],
  ],
  "Pulses, Veg & Basics": [
    ["Chapati (whole wheat)", "piece", 104, 3, 18, 3], ["Brown Rice", "bowl", 215, 5, 45, 2], ["White Bread", "slice", 80, 3, 15, 1], ["Brown Bread", "slice", 75, 4, 13, 1], ["Moong Dal", "bowl", 150, 10, 22, 2],
    ["Toor Dal", "bowl", 160, 9, 24, 3], ["Chana Masala", "bowl", 270, 12, 38, 8], ["Boiled Chickpeas", "bowl", 210, 12, 35, 3], ["Sprouts (moong)", "bowl", 110, 8, 19, 1], ["Soya Chunks (cooked)", "bowl", 170, 26, 12, 1],
    ["Curd / Yogurt", "bowl", 100, 6, 8, 5], ["Paneer", "100 g", 265, 18, 4, 20], ["Cheese slice", "piece", 70, 4, 1, 6], ["Butter", "tsp", 36, 0, 0, 4], ["Ghee", "tsp", 45, 0, 0, 5],
    ["Chicken Breast (cooked)", "100 g", 165, 31, 0, 4], ["Mutton Curry", "bowl", 350, 27, 7, 23], ["Prawn Curry", "bowl", 220, 22, 8, 11], ["Egg Curry", "bowl", 240, 14, 8, 17], ["Potato (boiled)", "piece", 110, 3, 25, 0],
  ],
};

export const CUISINES = Object.keys(RAW);
export const FOOD_DB = CUISINES.reduce((acc, c) => {
  acc[c] = RAW[c].map(([name, unit, calories, protein_g, carbs_g, fat_g]) => ({ name, unit, calories, protein_g, carbs_g, fat_g, cuisine: c }));
  return acc;
}, {});
export const ALL_FOODS = CUISINES.flatMap((c) => FOOD_DB[c]);
export function searchFoods(q) {
  const s = String(q || "").toLowerCase().trim();
  if (!s) return [];
  const words = s.split(/\s+/);
  return ALL_FOODS.filter((f) => words.every((w) => (f.name + " " + f.cuisine).toLowerCase().includes(w))).slice(0, 40);
}
