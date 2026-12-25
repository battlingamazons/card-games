// word|clue|picture (picture is an emoji; when present the tile shows only the picture).
// Clues are short, plain and friendly: they have to fit on a tile.
const RAW = `
CAT||🐱
DOG||🐶
COW||🐮
PIG||🐷
BEE||🐝
OWL||🦉
SUN||☀️
CAR||🚗
BUS||🚌
KEY||🔑
EGG||🥚
EAR||👂
EYE||👁️
BED||🛏️
MAP||🗺️
FOX||🦊
BAT||🦇
ICE||🧊
BOX||📦
MOON||🌙
STAR||⭐
TREE||🌳
BIRD||🐦
FISH||🐟
DUCK||🦆
FROG||🐸
BEAR||🐻
LION||🦁
CRAB||🦀
PEAR||🍐
CORN||🌽
CAKE||🎂
BELL||🔔
BOOK||📖
HOME||🏠
SHIP||🚢
BOAT||⛵
BIKE||🚲
FIRE||🔥
GIFT||🎁
ROSE||🌹
RING||💍
SOCK||🧦
TENT||⛺
DOOR||🚪
TAXI||🚕
BABY||👶
NOSE||👃
HEART||❤️
APPLE||🍎
LEMON||🍋
GRAPE||🍇
PEACH||🍑
BREAD||🍞
PIZZA||🍕
HORSE||🐴
MOUSE||🐭
WHALE||🐳
SNAIL||🐌
TRAIN||🚆
PLANE||✈️
TRUCK||🚚
CLOCK||⏰
CROWN||👑
TULIP||🌷
CLOUD||☁️
ANCHOR||⚓
CHEESE||🧀
CHERRY||🍒
BANANA||🍌
CAMERA||📷
GUITAR||🎸
CANDY||🍬
HONEY||🍯
ANT|Picnic pest
ARM|Has an elbow
BAG|Carry groceries in it
CAP|Baseball hat
CUP|Holds your tea
DAD|Father
DAY|Sunrise to sunset
DEN|Cozy room
ELM|Shady tree
FAN|Cools a room
GUM|Chewy treat
HEN|Lays eggs
HOP|Bunny's move
INK|Pen fluid
JAM|Toast spread
JAR|Pickle container
JET|Fast plane
JOY|Happiness
LAP|Where a cat sits
LID|Pot cover
MOM|Mother
NAP|Short sleep
NET|Catches fish
NUT|Squirrel's snack
OAK|Acorn tree
OAR|Rowing tool
PAN|Frying ___
PEA|Green pod veggie
PIE|Apple dessert
RUG|Floor covering
SAD|Not happy
SEA|Ocean
SKY|Blue above
SPA|Relaxing resort
TEA|Hot leaf drink
TIE|Dad's neckwear
TIN|Soup can metal
TOE|Part of a foot
TOY|Child's plaything
URN|Vase with a lid
VAN|Delivery vehicle
WAX|Candle material
WEB|Spider's home
YAM|Sweet potato cousin
GEM|Jewel
ZOO|Animals on display
AGE|Years lived
AIR|What we breathe
ALE|Pub drink
ATE|Had dinner
AXE|Chops wood
BET|Wager
BUN|Hot dog holder
COT|Camp bed
CRY|Shed tears
DEW|Morning moisture
DIM|Not bright
DRY|Not wet
EEL|Slippery fish
ERA|Period of history
FIG|Fruit in a cookie
FIR|Christmas tree
FLU|Winter bug
FUN|Good time
GAP|Space between
HAM|Easter meat
HAY|Horse's food
HUG|Warm embrace
INN|Small hotel
IVY|Climbing vine
KIN|Relatives
LAW|Court rule
LEG|Knee's place
LIP|Part of the mouth
MUD|Wet dirt
OLD|Not new
OWE|Be in debt
PAL|Friend
PAW|Cat's foot
PEN|Writes in ink
PET|Cat or dog
POT|Cooking vessel
RED|Color of a rose
RIB|Barbecue cut
ROW|Line of seats
SAW|Cuts lumber
SIP|Small drink
SUM|Total
TAN|Beach color
TAX|April payment
TEN|Number of fingers
TOP|Spinning toy
TUB|Bath place
USE|Put to work
VET|Animal doctor
WIG|Fake hair
WIN|Come in first
YES|Opposite of no
ACHE|Dull pain
ARCH|Curved bridge shape
BAKE|Cook in an oven
BARN|Farm building
BATH|Tub time
BEAN|Chili ingredient
BELT|Holds up pants
BOLT|Nut's partner
BOWL|Cereal dish
BULB|Tulip root
CALM|Peaceful
CAMP|Sleep in a tent
CARD|Birthday greeting
CART|Shopping ___
CHIP|Potato ___
CITY|Large town
CLAY|Potter's material
COAT|Winter wear
COIN|Penny or dime
COLD|Winter feeling
CORD|Lamp's wire
DAWN|Sunrise
DESK|Office furniture
DIME|Ten cents
DISH|Plate
DOLL|Child's toy figure
DUSK|Evening light
EASY|Not hard
FARM|Where crops grow
FAWN|Baby deer
FERN|Shady green plant
FILM|Movie
FLAG|Stars and Stripes
FOAM|Bubbly froth
FOOD|Meals
FORK|Dinner utensil
GAME|Chess or checkers
GATE|Garden entrance
GOAT|Billy or nanny
GOLD|Precious yellow metal
GOLF|Course sport
HAIR|Barber's work
HALL|Corridor
HARP|Angel's instrument
HAWK|Bird of prey
HEAT|Warmth
HERB|Basil or sage
HILL|Small mountain
HOOK|Fishing item
HORN|Car honker
HOSE|Garden sprayer
IRON|Presses shirts
JAZZ|Louis Armstrong music
KING|Ruler with a crown
KISS|Peck on the cheek
KNOB|Door turner
LAKE|Fishing spot
LAMB|Young sheep
LAMP|Reading light
LAWN|Mowed yard
LEAF|Part of a tree
LIME|Green citrus
LOAF|Bread shape
MAIL|Postal delivery
MASK|Face cover
MEAT|Steak or chops
MINT|Fresh breath candy
MOSS|Green stone cover
NAIL|Hammer's target
NAME|What you're called
NECK|Below the head
NEST|Bird's home
NOTE|Short letter
OATS|Oatmeal grain
OVEN|Bakes the bread
PAGE|Book sheet
PAIL|Bucket
PARK|Place with swings
PINE|Evergreen tree
PLUM|Purple fruit
POND|Duck's swimming hole
POOL|Place to swim
PORT|Harbor
RAIN|Needs an umbrella
RAKE|Gathers leaves
REST|Take it easy
RICE|Wedding shower
ROAD|Highway
ROCK|Stone
ROOF|Top of a house
ROOM|Space in a house
ROPE|Tug-of-war item
SAIL|Boat's canvas
SALT|Pepper's partner
SAND|Beach grains
SEAL|Barking sea animal
SEED|Plant starter
SILK|Smooth fabric
SING|Carry a tune
SNOW|Winter flakes
SOAP|Washes hands
SOFA|Living room seat
SOUP|Chicken noodle
SWAN|Graceful water bird
TAIL|Dog wags it
TALE|Story
TEAM|Players together
TIDE|Ocean's rise and fall
TOWN|Small city
TRAY|Serving platter
TUNE|Melody
VASE|Holds flowers
VEST|Sleeveless jacket
WAVE|Say hello with a hand
WIND|Blows the leaves
WING|Bird's flapper
WOOD|Cut from trees
WOOL|Sheep's coat
YARD|Backyard
YARN|Knitter's thread
ZEST|Lemon peel
ALARM|Wakes you up
ANGEL|Heavenly being
APRON|Cook's cover
AUNT|Mother's sister
BADGE|Sheriff's pin
BAKER|Makes the bread
BEACH|Sandy shore
BENCH|Park seat
BERRY|Small juicy fruit
BIRCH|White-barked tree
BLANK|Empty
BLOOM|Flower opening
BOARD|Chess ___
BRAIN|Thinks
BRICK|Red building block
BRIDE|Wedding star
BROOM|Sweeps the floor
BRUSH|Paints or combs
CABIN|Log home
CANAL|Man-made waterway
CANDLE|Birthday cake topper
CARGO|Ship's load
CHAIR|Seat with a back
CHALK|Blackboard stick
CHEEK|Rosy face part
CHEST|Pirate's treasure box
CHILD|Young person
CLEAN|Spotless
CLIMB|Go up a ladder
COACH|Team leader
COCOA|Hot chocolate
COUCH|Sofa
CRANE|Tall wading bird
CREAM|Coffee addition
CREEK|Small stream
DAISY|Flower with white petals
DANCE|Waltz or jig
DAIRY|Milk and cheese
DINER|Roadside restaurant
DRESS|Gown
DRIVE|Steer a car
EAGLE|Symbol of America
EARTH|Our planet
FABLE|Story with a moral
FAIRY|Tooth ___
FEAST|Big meal
FENCE|Yard border
FIELD|Open meadow
FLOOR|Walk on it
FLOUR|Baking powder base
FRESH|Just picked
FRUIT|Orange or plum
GHOST|Boo!
GLASS|Window material
GLOVE|Mitten's cousin
GRACE|Dinner prayer
GRAIN|Wheat or rye
GRASS|Lawn blades
GREEN|Color of grass
HAPPY|Joyful
HEDGE|Trimmed bush row
HOTEL|Place to stay
HOUSE|A place to live
IGLOO|Ice home
JELLY|Peanut butter's pal
JUICE|Orange drink
LADLE|Soup spoon
LEMON|Sour yellow fruit
LEVEL|Even
LIGHT|Not dark
LUNCH|Midday meal
MAPLE|Syrup tree
MARCH|Walk in step
MEDAL|Olympic prize
MELON|Cantaloupe
MERRY|Cheerful
MONEY|Cash
MOUTH|Place for a tongue
MUSIC|Song or symphony
NIGHT|When it's dark
NOISE|Racket
OCEAN|Big blue water
OLIVE|Martini fruit
ONION|Makes you cry
OTTER|Playful river animal
PAINT|Brush on color
PANDA|Black and white bear
PAPER|Newspaper stuff
PARTY|Celebration
PASTA|Spaghetti
PEARL|Oyster's gem
PIANO|Has 88 keys
PILOT|Flies the plane
PLATE|Dinner dish
PORCH|Rocking chair spot
QUEEN|Ruler with a crown
QUILT|Patchwork blanket
QUIET|Hushed
RADIO|Plays the news
RANCH|Cowboy's home
RIVER|Flowing water
ROBIN|Spring bird
SALAD|Lettuce dish
SCARF|Neck warmer
SHEEP|Gives wool
SHELF|Holds books
SHIRT|Button-up top
SHORE|Water's edge
SKIRT|Waist-down garment
SLEEP|Dream time
SMILE|Happy face
SNAKE|Slithering reptile
SOUTH|Opposite of north
SPOON|Stirring utensil
STAMP|Letter's corner
STEAM|Hot vapor
STONE|Pebble
STORE|Shop
STORM|Thunder and lightning
STOVE|Cooks the dinner
SUGAR|Sweetener
SWEET|Like candy
TABLE|Dinner furniture
TASTE|Tongue's job
TEETH|Dentist's concern
TIGER|Striped big cat
TOAST|Browned bread
TOWEL|Dries you off
TRAIL|Hiking path
TRUNK|Elephant's nose
UNCLE|Father's brother
VOICE|Singer's gift
WAGON|Child's pull toy
WATCH|Wristwatch
WATER|Quenches thirst
WHEAT|Bread grain
WHEEL|Round and rolling
WOMAN|Grown female
YOUTH|Early years
ACTION|Movie director's cue
ANIMAL|Zoo resident
ARTIST|Painter
AUTUMN|Season of falling leaves
BASKET|Picnic carrier
BEAUTY|Lovely quality
BIRDIE|Golf score
BOTTLE|Holds the milk
BREEZE|Gentle wind
BRIDGE|Crosses the river
BUTTER|Spread on toast
BUTTON|Shirt fastener
CASTLE|King's home
CEREAL|Breakfast bowlful
CIRCUS|Big top show
COFFEE|Morning brew
COOKIE|Milk's partner
COTTON|Soft fabric
DINNER|Evening meal
DOCTOR|Gives a checkup
DRAGON|Fire breather
ENGINE|Makes a car go
FAMILY|Relatives
FARMER|Grows the crops
FINGER|Wears a ring
FLOWER|Daisy or rose
FOREST|Many trees
GARDEN|Grows tomatoes
GINGER|Spicy root
GUITAR|Strummed instrument
HAMMER|Drives a nail
HARBOR|Safe port
HEALTH|Good wellness
HOCKEY|Puck sport
INSECT|Bug
JACKET|Light coat
JUNGLE|Tropical forest
KETTLE|Boils water
KITTEN|Baby cat
LADDER|Climb to the roof
LEMONS|Sour fruits
LETTER|Written message
MARBLE|Cool white stone
MEADOW|Grassy field
MIRROR|Shows your face
MONKEY|Banana lover
MUFFIN|Breakfast baked good
NAPKIN|Wipes your mouth
NEPHEW|Brother's son
ORANGE|Citrus fruit
PALACE|Royal residence
PARADE|Marching band event
PEPPER|Salt's partner
PICNIC|Meal on a blanket
PILLOW|Rest your head on it
PLANET|Mars or Venus
POCKET|Coin holder
POTATO|Spud
PUPPET|Strings attached
RABBIT|Hops and eats carrots
RIBBON|Gift decoration
ROCKET|Space vehicle
SADDLE|Horse seat
SAILOR|Ship crewman
SEASON|Spring or fall
SHADOW|Follows you in the sun
SILVER|Shiny metal
SPIDER|Eight-legged weaver
SPRING|Season of flowers
SUMMER|Hottest season
SUPPER|Evening meal
TEACUP|Tea holder
THREAD|Sewing need
TICKET|Entry pass
TOMATO|Red garden fruit
TUNNEL|Passage through a hill
TURKEY|Thanksgiving bird
VIOLIN|Fiddle
WALNUT|Brain-shaped nut
WINDOW|Glass in the wall
WINTER|Coldest season
WONDER|Marvel
// two-letter answers: US state abbreviations and chemical element symbols
AL|Alabama abbr.|
AK|Alaska abbr.|
AZ|Arizona abbr.|
AR|Arkansas abbr.|
CA|California abbr.|
CO|Colorado abbr.|
CT|Conn. abbr.|
DE|Delaware abbr.|
FL|Florida abbr.|
GA|Georgia abbr.|
HI|Hawaii abbr.|
ID|Idaho abbr.|
IL|Illinois abbr.|
IN|Indiana abbr.|
IA|Iowa abbr.|
KS|Kansas abbr.|
KY|Kentucky abbr.|
LA|Louisiana abbr.|
ME|Maine abbr.|
MD|Maryland abbr.|
MA|Mass. abbr.|
MI|Michigan abbr.|
MN|Minnesota abbr.|
MS|Miss. abbr.|
MO|Missouri abbr.|
MT|Montana abbr.|
NE|Nebraska abbr.|
NV|Nevada abbr.|
NH|New Hampshire abbr.|
NJ|New Jersey abbr.|
NM|New Mexico abbr.|
NY|New York abbr.|
NC|North Carolina abbr.|
ND|North Dakota abbr.|
OH|Ohio abbr.|
OK|Oklahoma abbr.|
OR|Oregon abbr.|
PA|Penn. abbr.|
RI|Rhode Island abbr.|
SC|South Carolina abbr.|
SD|South Dakota abbr.|
TN|Tennessee abbr.|
TX|Texas abbr.|
UT|Utah abbr.|
VT|Vermont abbr.|
VA|Virginia abbr.|
WA|Washington abbr.|
WV|West Virginia abbr.|
WI|Wisconsin abbr.|
WY|Wyoming abbr.|
HE|Helium symbol|
LI|Lithium symbol|
BE|Beryllium symbol|
NA|Sodium symbol|
MG|Magnesium symbol|
SI|Silicon symbol|
CL|Chlorine symbol|
FE|Iron symbol|
NI|Nickel symbol|
CU|Copper symbol|
ZN|Zinc symbol|
BR|Bromine symbol|
KR|Krypton symbol|
AG|Silver symbol|
SN|Tin symbol|
XE|Xenon symbol|
BA|Barium symbol|
PT|Platinum symbol|
AU|Gold symbol|
HG|Mercury symbol|
PB|Lead symbol|
RA|Radium symbol|
RN|Radon symbol|
TI|Titanium symbol|
CR|Chromium symbol|
SR|Strontium symbol|
CS|Cesium symbol|
GE|Germanium symbol|
SE|Selenium symbol|
ZR|Zirconium symbol|
`;

export interface Word {
  word: string;
  clue: string;
  pic: string;
}

const seen = new Set<string>();
export const WORDS: Word[] = [];
for (const line of RAW.split('\n')) {
  if (!line.trim()) continue;
  const [w, clue, pic] = line.split('|');
  if (!/^[A-Z]{2,6}$/.test(w) || seen.has(w)) continue;
  if (!clue && !pic) continue;
  seen.add(w);
  WORDS.push({ word: w, clue: clue ?? '', pic: pic ?? '' });
}
