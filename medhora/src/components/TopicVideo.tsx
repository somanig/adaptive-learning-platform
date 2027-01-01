import './TopicVideo.css';

export type TopicVideoDetails = {
  title: string;
  description: string;
  provider: string;
  url: string;
};

export type TopicVideoState =
  | { status: 'available'; videos: TopicVideoDetails[] }
  | { status: 'coming-soon' };

type TopicVideoProps = {
  level: number;
  pathway: 'standard' | 'foundation' | null;
  topic: string;
};

const topicVideos: Record<string, TopicVideoDetails | TopicVideoDetails[]> = {
  '1|common|Numbers up to 100': {
    title: 'Primary 1: Numbers to 100',
    description: 'Practise counting, place value, comparing numbers and number bonds up to 100.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=dw60qbCbc7U',
  },
  '1|common|2D Shapes': {
    title: '2D Shapes Song',
    description: 'A colourful song introducing circles, squares, triangles, rectangles and other common flat shapes.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=nFvBPFf9ZK0',
  },
  '1|common|Multiplication and Division': [
    {
      title: 'Multiplication Using Groups',
      description: 'Learn how multiplication represents equal groups.',
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=k5LBo2-5DPg',
    },
    {
      title: 'Simple Division by Sharing',
      description: 'See how to divide by sharing objects equally.',
      provider: 'Maths Made Easy',
      url: 'https://www.youtube.com/watch?v=n3h5zlHP5mQ',
    },
  ],
  '1|common|Length': {
    title: 'Measuring Length in Centimetres',
    description: 'A short visual lesson on measuring and estimating lengths using centimetres.',
    provider: 'Matholia',
    url: 'https://www.youtube.com/watch?v=tuBLuIW1U70',
  },
  '1|common|Time': [
    {
      title: 'Telling Time: AM and PM',
      description: 'Learn to read a clock to the hour and use AM and PM.',
      provider: 'Matholia',
      url: 'https://www.youtube.com/watch?v=xrwQIYmoYhs',
    },
    {
      title: 'Telling Time: Past and To',
      description: 'Practise reading half-hour times on analogue and digital clocks.',
      provider: 'Matholia',
      url: 'https://www.youtube.com/watch?v=f1AavpvRLvo',
    },
  ],
  '1|common|Picture Graphs': {
    title: 'Making Picture Graphs',
    description: 'Learn how to organise information and create a simple picture graph.',
    provider: 'Matholia',
    url: 'https://www.youtube.com/watch?v=RQDmO1IcTdE',
  },
  '1|common|Money': {
    title: 'Primary 1: Money',
    description: 'Learn to recognise Singapore currency, count coins and notes, and work with simple money amounts.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=FDavAug1mZA',
  },
  '1|common|Addition and Subtraction': {
    title: 'Primary 1 Maths: Number Bonds Made Easy',
    description: 'Learn how number bonds show parts and wholes, and how they help with addition and subtraction.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=uWjFOu5HJ5s',
  },
  '2|common|Fraction of a Whole': {
    title: 'Fractions Song For Kids',
    description: 'A short animated introduction to fractions and parts of a whole.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
  },
  '2|common|Numbers up to 1000': {
    title: 'Primary 2: Numbers to 1000',
    description: 'Practise counting, reading, writing, comparing and ordering numbers up to one thousand.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=uT46qzNzqdA',
  },
  '2|common|Addition and Subtraction': {
    title: 'Addition for Primary 2',
    description: 'A Primary 2 lesson covering the addition part of this topic.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=VWk8ygxRm54',
  },
  '2|common|Picture Graphs with Scales': [
    {
      title: 'Primary 2: Picture Graphs',
      description: 'Learn to read and interpret picture graphs that use scales.',
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=Z6IDJzxvrys',
    },
    {
      title: 'Bar Graphs and Picture Graphs Song',
      description: 'An animated lesson on reading and interpreting picture graphs and bar graphs.',
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=yZJR2MzkBrU',
    },
  ],
  '2|common|Multiplication and Division': {
    title: 'Primary 2 Multiplication Word Problem',
    description: 'A short worked Singapore Maths example from the multiplication part of this topic.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=BOS5VGZzucM',
  },
  '2|common|Length, Mass and Volume': {
    title: 'Primary 2: Volume',
    description: 'Learn to measure, compare and order volumes in litres, including simple volume calculations.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=oGWUssbs-HI',
  },
  '2|common|Money': {
    title: 'Primary 2: Money',
    description: 'Practise counting dollars and cents, converting amounts and comparing money values.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=geLtuQFeYU4',
  },
  '2|common|Time': {
    title: 'Primary 2: Time',
    description: 'Learn to tell time to the minute, measure duration and convert hours and minutes.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=i40MS4Vysiw',
  },
  '2|common|2D Shapes': {
    title: '2D Shapes Song',
    description: 'An animated refresher on identifying and naming common two-dimensional shapes.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=nFvBPFf9ZK0',
  },
  '2|common|3D Shapes': {
    title: '3D Shapes Song For Kids',
    description: 'An animated introduction to spheres, cylinders, pyramids, cubes and cones.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=ZnZYK83utu0',
  },
  '3|common|Addition and Subtraction': {
    title: 'How to Solve Addition Problems',
    description: 'A Primary 3 lesson showing how to solve an addition problem with missing digits.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=WX3qOkMspjs',
  },
  '3|common|Bar Graphs': {
    title: 'Bar Graphs and Picture Graphs Song',
    description: 'An animated lesson on reading and interpreting bar graphs and picture graphs.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=yZJR2MzkBrU',
  },
  '3|common|Perpendicular and Parallel Lines': {
    title: 'What Is a Rectangle? Parallel and Perpendicular Lines',
    description: 'Learn what parallel and perpendicular lines are, and how they appear in rectangles.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=O7wj6A4XL0M',
  },
  '3|common|Time': {
    title: 'Telling Time to the Minute',
    description: 'An animated lesson on reading time to the nearest minute and understanding AM and PM.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=zaOc-4TA4lk',
  },
  '3|common|Angles': {
    title: 'Angles Song: Acute, Obtuse and Right Angles',
    description: 'An animated introduction to different types of angles and how to measure them.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=NVuMULQjb3o',
  },
  '3|common|Multiplication and Division': {
    title: 'Primary 3 Division Word Problem',
    description: 'A short model-drawing lesson for the division part of this topic.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=E1Pbudqfbrg',
  },
  '3|common|Equivalent fractions': {
    title: 'Equivalent Fractions Song',
    description: 'A colourful lesson showing how different fractions can represent the same amount.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=vKXqzpz-G0s',
  },
  '3|common|Numbers up to 10 000': {
    title: 'Numbers to 10 000',
    description: 'A Primary 3 lesson on numbers up to ten thousand.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=hkpiNB4jwKM',
  },
  '3|common|Money': {
    title: 'P3 Money Word Problem',
    description: 'A Singapore Maths worked example involving a Primary 3 money problem.',
    provider: 'SAM n Philz Club',
    url: 'https://www.youtube.com/watch?v=YUy_WqQ1ZeE',
  },
  '3|common|Length, Mass and Volume': [
    {
      title: 'Kilometres and Metres',
      description: 'Learn to convert between kilometres and metres using place value.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=XNBLEuyLFCs',
    },
    {
      title: 'Kilograms and Grams',
      description: 'Learn to convert between kilograms and grams using place value.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=575aEAg4o5M',
    },
    {
      title: 'Litres and Millilitres',
      description: 'Learn to convert between litres and millilitres and read measuring cups.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=ybjo2xjEM2Q',
    },
  ],
  '3|common|Area and Perimeter': {
    title: 'Grade 3 Area and Perimeter',
    description: 'A Primary 3 lesson introducing area and perimeter.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=44qCJDrmjLU',
  },
  '4|common|Numbers up to 100 000': {
    title: 'Numbers to 100 000',
    description: 'A focused lesson on reading and understanding numbers up to one hundred thousand.',
    provider: 'Matholia',
    url: 'https://www.youtube.com/watch?v=kqz-8C8S-ZY',
  },
  '4|common|Fraction of a Set': {
    title: 'Primary 4 Maths: Fraction of a Set Word Problem',
    description: 'A Primary 4 overview with a worked example involving a fraction of a set and the remaining amount.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=Dpl9gzchhKI',
  },
  '4|common|Addition and Subtraction': {
    title: 'Whole Number Addition and Subtraction',
    description: 'A Primary 4 Singapore Maths worked example using a comparison model.',
    provider: 'Maths Made Easy',
    url: 'https://www.youtube.com/watch?v=Of5cIkKyisc',
  },
  '4|common|Area and Perimeter': {
    title: 'Primary 4 Mathematics: Area, Perimeter and Geometry Revision',
    description: 'A quick Primary 4 revision video that includes area, perimeter, lines and angles.',
    provider: 'iMatter SG',
    url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
  },
  '4|common|Angles': {
    title: 'Primary 4 Mathematics: Lines and Angles Revision',
    description: 'A quick Primary 4 revision video that includes geometry, lines and angles.',
    provider: 'iMatter SG',
    url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
  },
  '4|common|Four Operations': {
    title: 'Multi-Step Word Problems Song',
    description: 'An animated lesson on choosing addition, subtraction, multiplication or division to solve two-step problems.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=_Vzd16NqR_U',
  },
  '4|common|Mixed Numbers and Improper Fractions': {
    title: 'Convert a Mixed Number to a Decimal',
    description: 'A short Primary 4 lesson showing how to convert the fractional part and combine it with the whole number.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=Z4wC3q2c5Kk',
  },
  '4|common|Multiplication and Division': {
    title: 'Multiply Two-Digit Numbers by Two-Digit Numbers',
    description: 'A Primary 4 worked lesson for the multiplication part of this topic.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=AGtVPsR7YJ8',
  },
  '4|common|Decimals up to 3 decimal places': {
    title: 'Expanded Form with Decimals',
    description: 'A catchy lesson on tenths, hundredths, thousandths and decimal place value.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=GYbmY0D_N8Y',
  },
  '4|common|Tables, Line Graphs and Pie Charts': [
    {
      title: 'Primary 4: Tables and Line Graphs',
      description: 'Learn to complete a table from data and read information from tables and line graphs.',
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=SjfNcQdeI7s',
    },
    {
      title: 'Primary 4: Pie Charts',
      description: 'Learn to read and interpret data displayed in pie charts.',
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=kHj_R8MDf0c',
    },
  ],
  '4|common|Rectangle and Square': {
    title: 'Primary 4: Rectangle and Square',
    description: 'Learn the properties of squares and rectangles and how to draw them accurately.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=u5RqXb6mXJU',
  },
  '4|common|Line Symmetry': {
    title: 'Symmetry Song for Kids',
    description: 'An animated lesson on identifying lines of symmetry in two-dimensional shapes.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=SJlhywRfvh8',
  },
  '4|common|Nets': {
    title: 'Primary 4: Nets of 3D Shapes',
    description: 'Learn to identify and draw nets for cubes, cuboids, cylinders, prisms and pyramids.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=IdX3ZidXjuo',
  },
  '4|common|Factors and Multiples': {
    title: 'How to Find Factors of a Number',
    description: 'A Primary 4 lesson showing how to identify the factors of a number with worked examples.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
  },
  '5|standard|Numbers up to 10 million': {
    title: 'How to Read 7-Digit Numbers',
    description: 'A Primary 5 lesson showing how to read large whole numbers using place value.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=jpl12gpy9A0',
  },
  '5|foundation|Tables, Bar Graphs and Line Graphs': [
    {
      title: 'Primary 4: Tables and Line Graphs',
      description: 'Learn to complete tables from data and interpret line graphs.',
      provider: 'Singapore Spontaneous Math',
      url: 'https://www.youtube.com/watch?v=SjfNcQdeI7s',
    },
    {
      title: 'Bar Graphs and Picture Graphs Song',
      description: 'An animated lesson on reading and interpreting bar graphs.',
      provider: 'NUMBEROCK',
      url: 'https://www.youtube.com/watch?v=yZJR2MzkBrU',
    },
  ],
  '5|foundation|Numbers up to 10 million': {
    title: 'How to Read 7-Digit Numbers',
    description: 'A Primary 5 lesson showing how to read large whole numbers using place value.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=jpl12gpy9A0',
  },
  '5|standard|Four Operations': {
    title: 'Learn Order of Operations in 5 Minutes',
    description: 'A Primary 5 lesson explaining which operation to do first when an expression has mixed operations and brackets.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
  },
  '5|standard|Angles': {
    title: 'Primary 5: Angles and Triangles',
    description: 'Learn angles on a straight line and at a point, vertically opposite angles, and triangle angle properties.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=dioTFHUUOOw',
  },
  '5|foundation|Angles': {
    title: 'Primary 5: Angles and Triangles',
    description: 'Learn angles on a straight line and at a point, vertically opposite angles, and triangle angle properties.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=dioTFHUUOOw',
  },
  '5|standard|Percentage': [
    {
      title: 'Primary 5: Convert a Fraction to a Percentage',
      description: 'A Singapore Maths worked example showing how to express a fraction as a percentage.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=-TpSqEcAGHE',
    },
    {
      title: 'Primary 5: Percentage Word Problem on Discounts',
      description: 'A worked percentage problem involving money, discounts and prices.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=XvsVuoFWXTY',
    },
  ],
  '5|standard|Fraction and Division': {
    title: 'How to Divide Fractions',
    description: 'A visual explanation of fraction division, including why the reciprocal rule works.',
    provider: 'Tambuwal Maths Class',
    url: 'https://www.youtube.com/watch?v=KMKkRL0pq3c',
  },
  '5|standard|Rate': {
    title: 'Primary 5 Math Question on Rate',
    description: 'A short Singapore Maths worked example showing how quantities are related in a rate problem.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
  },
  '5|standard|Parallelogram, Rhombus and Trapezium': {
    title: 'Primary 5: Parallelogram, Rhombus and Trapezium',
    description: 'Learn the properties of these quadrilaterals and how to find unknown angles.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=KOlpcKR5OKU',
  },
  '5|standard|Triangle': {
    title: 'Primary 5: Different Types of Triangles',
    description: 'Learn the properties of isosceles, equilateral and right-angled triangles.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=iFyFfdd1ZWE',
  },
  '5|standard|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Understand how the volume formula for cubes and cuboids is built and applied.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '5|foundation|Four Operations': {
    title: 'Primary 5: Four Operations Word Problems',
    description: 'A Primary 5 worked example using the four operations to solve a word problem.',
    provider: 'Lim Yu Su',
    url: 'https://www.youtube.com/watch?v=UjZisNqPYo4',
  },
  '5|foundation|Time': {
    title: '5th Grade Maths: Elapsed Time',
    description: 'A Grade 5 topic overview introducing elapsed time and calculating how long an activity lasts.',
    provider: 'Education Galaxy',
    url: 'https://www.youtube.com/watch?v=wwTd5qttmDg',
  },
  '5|foundation|Rate': {
    title: 'Primary 5 Math Question on Rate',
    description: 'A worked Primary 5 example showing how quantities are related in a rate problem.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=R-u5Kzof3hM',
  },
  '5|foundation|Perpendicular and Parallel Lines': {
    title: 'What Is a Rectangle? Parallel and Perpendicular Lines',
    description: 'Learn what parallel and perpendicular lines are, and how they appear in rectangles.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=O7wj6A4XL0M',
  },
  '5|foundation|Rectangle and Square': {
    title: 'Primary 4: Rectangle and Square',
    description: 'Learn the properties of squares and rectangles and how to draw them accurately.',
    provider: 'Singapore Spontaneous Math',
    url: 'https://www.youtube.com/watch?v=u5RqXb6mXJU',
  },
  '5|foundation|Factors and Multiples': {
    title: 'How to Find Factors of a Number',
    description: 'A worked lesson on finding factors, one part of the factors-and-multiples topic.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=v4Yq_11Chwo',
  },
  '5|foundation|Concepts of Fractions': {
    title: 'Fractions Song For Kids',
    description: 'An animated refresher on fractions as parts of a whole.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=lTce7f6KGE0',
  },
  '5|foundation|Decimals up to 3 decimal places': {
    title: 'Expanded Form with Decimals',
    description: 'A catchy lesson on tenths, hundredths, thousandths and decimal place value.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=GYbmY0D_N8Y',
  },
  '5|foundation|Area and Perimeter': {
    title: 'Primary 4 Mathematics: Area, Perimeter and Geometry Revision',
    description: 'A revision lesson with worked examples involving area and perimeter.',
    provider: 'iMatter SG',
    url: 'https://www.youtube.com/watch?v=7Qe36NElx3k',
  },
  '5|foundation|Equivalent Fractions': {
    title: 'Equivalent Fractions Song',
    description: 'A colourful lesson showing how different fractions can represent the same amount.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=vKXqzpz-G0s',
  },
  '5|foundation|Mixed Numbers and Improper Fractions': {
    title: 'Convert a Mixed Number to a Decimal',
    description: 'A short worked lesson on converting the fractional part of a mixed number into a decimal.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=Z4wC3q2c5Kk',
  },
  '5|foundation|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Understand how the volume formula for cubes and cuboids is built and applied.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '5|standard|Area of Triangle': {
    title: 'Area of Triangle Question for Primary 5',
    description: 'A worked Primary 5 example applying the area of a triangle.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=T68s40H-xig',
  },
  '6|standard|Four Operations': {
    title: 'Learn Order of Operations in 5 Minutes',
    description: 'A P5/P6 revision lesson explaining the order of mixed operations and brackets.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
  },
  '6|standard|Area and Circumference of Circle': [
    {
      title: 'Area of a Circle',
      description: 'A visual explanation of the formula for the area of a circle.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=XPihvDrsRg4',
    },
    {
      title: 'Circumference of a Circle',
      description: 'Learn what circumference means and how to calculate it using the diameter or radius.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=wxDWyDVnp8w',
    },
  ],
  '6|standard|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Review the volume formula for cubes and cuboids before trying more advanced Primary 6 problems.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '6|standard|Special Quadrilaterals': {
    title: 'Finding Unknown Angles in Composite Figures',
    description: 'A Primary 6 lesson using angle properties of triangles, squares, rectangles, parallelograms, rhombuses and trapeziums.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=vgvIoZ-Up-0',
  },
  '6|standard|Algebra': {
    title: 'What Is Algebra and Algebraic Expressions?',
    description: 'A short Primary 6 lesson introducing variables and writing algebraic expressions.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=BzOICjzvvJk',
  },
  '6|standard|Percentage': {
    title: 'Finding the Whole Given a Part and a Percentage',
    description: 'A Primary 6 worked lesson on finding a whole when its part and percentage are known.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=rO4Fv51qOX0',
  },
  '6|standard|Average of a Set of Data': {
    title: 'What Is Average?',
    description: 'A short visual lesson explaining what an average means and how to calculate it.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
  },
  '6|foundation|Area of Triangle': {
    title: 'Area of Triangle Question for Primary 5',
    description: 'A worked example applying the area of a triangle to a problem-solving question.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=T68s40H-xig',
  },
  '6|foundation|Volume of Cube and Cuboid': {
    title: 'Primary 5: Volume of Cubes and Cuboids',
    description: 'Understand how the volume formula for cubes and cuboids is built and applied.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=kWkKGYWWGqQ',
  },
  '6|foundation|Four Operations': {
    title: 'Learn Order of Operations in 5 Minutes',
    description: 'A P5/P6 lesson explaining the order of mixed operations and brackets.',
    provider: 'Practicle Math',
    url: 'https://www.youtube.com/watch?v=1ApORnBAPXQ',
  },
  '6|foundation|Multiplication and Division': {
    title: 'Primary 6: Division of Decimals',
    description: 'A Primary 6 worked example on dividing decimal numbers.',
    provider: 'Singapore Math Guru',
    url: 'https://www.youtube.com/watch?v=gYifKEbRStc',
  },
  '6|foundation|Percentage': [
    {
      title: 'Primary 5: Convert a Fraction to a Percentage',
      description: 'A Singapore Maths worked example showing how to express a fraction as a percentage.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=-TpSqEcAGHE',
    },
    {
      title: 'Primary 5: Percentage Word Problem on Discounts',
      description: 'A worked percentage problem involving money, discounts and prices.',
      provider: 'Home Campus',
      url: 'https://www.youtube.com/watch?v=XvsVuoFWXTY',
    },
  ],
  '6|foundation|Pie Charts': {
    title: 'Primary 6 PSLE: Graph and Pie Chart Question',
    description: 'A worked Primary 6 example explaining how to read and analyse a pie chart.',
    provider: 'Nithin Academy',
    url: 'https://www.youtube.com/watch?v=oMXKo3-ieBI',
  },
  '6|foundation|Rectangle, Square and Triangle': {
    title: 'Finding Unknown Angles in Composite Figures',
    description: 'A Primary 6 lesson using angle properties of triangles, squares and rectangles.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=vgvIoZ-Up-0',
  },
  '6|foundation|Fraction and Division': {
    title: 'How to Divide a Proper Fraction by a Whole Number',
    description: 'A Primary 6 visual lesson on sharing a fraction equally and dividing fractions by whole numbers.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=_gA_58BVrlk',
  },
  '6|foundation|Average of a Set of Data': {
    title: 'What Is Average?',
    description: 'A short visual lesson explaining what an average means and how to calculate it.',
    provider: 'Home Campus',
    url: 'https://www.youtube.com/watch?v=-UWN1jGeprk',
  },
  '6|standard|Ratio': {
    title: 'Ratios Song',
    description: 'An animated song introducing ratios, comparing quantities and simplifying ratios.',
    provider: 'NUMBEROCK',
    url: 'https://www.youtube.com/watch?v=zTiw-uP8q5w',
  },
};

function getCurriculumPathway(level: number, pathway: 'standard' | 'foundation' | null): string {
  return level >= 5 ? pathway ?? 'standard' : 'common';
}

export function getTopicVideoState(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoState {
  const key = `${level}|${getCurriculumPathway(level, pathway)}|${topic}`;
  const matchingVideos = topicVideos[key];
  if (!matchingVideos) return { status: 'coming-soon' };
  return {
    status: 'available',
    videos: Array.isArray(matchingVideos) ? matchingVideos : [matchingVideos],
  };
}

export function getTopicVideo(
  level: number,
  pathway: 'standard' | 'foundation' | null,
  topic: string,
): TopicVideoDetails | null {
  const state = getTopicVideoState(level, pathway, topic);
  return state.status === 'available' ? state.videos[0] ?? null : null;
}

export default function TopicVideo({ level, pathway, topic }: TopicVideoProps) {
  if (!topic) return null;

  const state = getTopicVideoState(level, pathway, topic);

  return (
    <section className="mh-topic-video" aria-labelledby="mh-topic-video-title">
      <div className="mh-topic-video-heading">
        <div>
          <p className="mh-topic-video-eyebrow">LEARN BEFORE YOU PRACTISE</p>
          <h2 id="mh-topic-video-title">{state.status === 'available' && state.videos.length > 1 ? 'Watch topic videos' : 'Watch a topic video'}</h2>
        </div>
        <span className="mh-topic-video-status">
          {state.status === 'available' ? `${state.videos.length} ${state.videos.length === 1 ? 'video lesson' : 'video lessons'}` : 'Coming soon'}
        </span>
      </div>
      {state.status === 'available' ? (
        <div className="mh-topic-video-lessons">
          {state.videos.map((video) => (
            <a
              className="mh-topic-video-link"
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Watch ${video.title} on ${video.provider} (opens in a new tab)`}
              key={video.url}
            >
              <span className="mh-topic-video-play" aria-hidden="true">▶</span>
              <span className="mh-topic-video-copy">
                <strong>{video.title}</strong>
                <span>{video.description}</span>
                <small>{video.provider} · Opens in a new tab</small>
              </span>
              <span className="mh-topic-video-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      ) : (
        <p className="mh-topic-video-empty">
          We are preparing a lesson for this exact topic. No unrelated video will be shown.
        </p>
      )}
    </section>
  );
}
