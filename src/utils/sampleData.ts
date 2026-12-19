import { parseCsvString } from './csvParser';
import type { Dataset } from '../types';

/**
 * Realistic retail sales CSV demonstration dataset containing:
 * - Multiple data types (Order ID, Order Date, Customer Name, Product, Category, Quantity, Unit Price, Total Sales, Region, Payment Method, Status)
 * - Deliberate missing values, exact duplicate rows, inconsistent casing/whitespace,
 *   one inconsistent date format, invalid numeric values, and Unicode/quoted fields
 *   so users can immediately demonstrate DataPilot's quality & cleaning features.
 */
export const SAMPLE_SALES_CSV = `Order ID,Order Date,Customer Name,Product,Category,Quantity,Unit Price,Total Sales,Region,Payment Method,Status
ORD-1001,2025-01-04,Aarav Sharma,UltraBook Pro 14,Electronics,1,84999,84999,North,Credit Card,Completed
ORD-1002,2025-01-05,Priya Nair,Ergonomic Mesh Chair,Furniture,2,12500,25000,South,UPI,Completed
ORD-1003,2025-01-06,José García,Wireless Mechanical Keyboard,Electronics,3,4200,12600,West,Credit Card,Completed
ORD-1004,2025-01-08,Sneha Patel,Stainless Steel Flask,Accessories,10,850,8500,West,Debit Card,Completed
ORD-1005,2025-01-10,Rohan Verma,4K Monitor 27-inch,Electronics,2,28500,57000,North,Net Banking,Completed
ORD-1006,2025-01-12,Meera Iyer,Standing Desk Converter,Furniture,1,18900,18900,South,UPI,Completed
ORD-1007,2025-01-14,Vikram Desai,"USB-C Hub, 8-in-1",Accessories,4,2950,11800,West,Credit Card,Completed
ORD-1008,2025-01-16,Ananya Gupta,Noise-Cancelling Headphones,Electronics,2,15999,31998,East,Credit Card,Completed
ORD-1009,2025-01-18,Kabir Malhotra,Leather Laptop Sleeve,Accessories,5,1750,8750,North,UPI,Completed
ORD-1010,2025-01-20,Renée Müller,Smart LED Desk Lamp,Furniture,3,3100,9300,East,Debit Card,Completed
ORD-1011,2025-01-22,Diya Kulkarni,Bluetooth Speaker Mini,electronics,4,3400,13600,South,UPI,Completed
ORD-1012,2025-01-24,Arjun Mehta,Webcam HD 1080p,Electronics,3,3800,11400,West,Credit Card,Completed
ORD-1013,2025-01-26,Ishita Roy,,Furniture,1,16500,16500,East,Net Banking,Completed
ORD-1014,2025-01-28,Siddharth Joshi,Tablet Stand Aluminum,Accessories,6,1450,8700,North,UPI,Completed
ORD-1015,2025-01-30,Neha Kapoor,UltraBook Pro 14,Electronics,1,84999,84999,West,Credit Card,Completed
ORD-1016,2025-02-02,Karan Singh,Executive Office Desk,Furniture,1,24500,24500, north ,Net Banking,Completed
ORD-1017,2025-02-04,Pooja Menon,Wireless Mouse Pro,Electronics,8,1950,15600,South,UPI,Completed
ORD-1018,2025-02-06,Rahul Chatterjee,Cable Organizer Kit,Accessories,12,650,7800,East,Debit Card,Completed
ORD-1019,2025-02-08,Tanvi Sharma,4K Monitor 27-inch,Electronics,1,28500,28500,North,Credit Card,Shipped
ORD-1020,2025-02-10,Devansh Rao,Ergonomic Mesh Chair,Furniture,3,12500,37500,South,Credit Card,Completed
ORD-1021,2025-02-12,Aditi Bansal,Smartwatch Series 5,Electronics,2,21999,43998,,UPI,Completed
ORD-1022,2025-02-14,Manish Tiwari,Noise-Cancelling Headphones,Electronics,1,15999,15999,West,Debit Card,Completed
ORD-1023,2025-02-16,Kavya Reddy,Smart LED Desk Lamp,Furniture,4,3100,12400,South,UPI,Completed
ORD-1024,2025-02-18,Nikhil Jain,Power Bank 20000mAh,Accessories,5,2400,12000,North,UPI,Completed
ORD-1025,2025-02-20,Shruti Pillai,Laptop Backpack 30L,Accessories,3,3600,10800,South,Credit Card,Completed
ORD-1026,2025-02-22,Harsh Agarwal,Wireless Mechanical Keyboard,Electronics,2,4200,8400,East,Net Banking,Returned
ORD-1027,2025-02-24,Riya Sen,Standing Desk Converter,Furniture,2,18900,37800,West,Credit Card,Completed
ORD-1028,2025-02-26,Gaurav Khanna,Webcam HD 1080p,Electronics,4,3800,15200,North,UPI,Completed
ORD-1029,2025-02-28,Bhavna Saxena,Stainless Steel Flask,Accessories,8,850,,East,Debit Card,Completed
ORD-1030,2025-03-02,Vivek Nambiar,UltraBook Pro 14,Electronics,2,84999,169998,South,Credit Card,Completed
ORD-1031,2025-03-04,Sakshi Mishra,Wireless Mouse Pro,Electronics,5,1950,9750,North,UPI,Completed
ORD-1032,2025-03-06,Amit Choudhary,Executive Office Desk,Furniture,2,24500,49000,West,Net Banking,Completed
ORD-1033,2025-03-08,Nisha Bhat,Leather Laptop Sleeve,Accessories,4,1750,7000,South,Debit Card,Completed
ORD-1034,2025-03-10,Pranav Gokhale,Bluetooth Speaker Mini,Electronics,3,3400,10200,West,UPI,Completed
ORD-1035,15/03/2025,Sonal Verma,4K Monitor 27-inch,Electronics,2,28500,57000,North,Credit Card,Completed
ORD-1036,2025-03-14,Deepak Yadav,Ergonomic Mesh Chair,Furniture,1,12500,12500,East,UPI,Completed
ORD-1037,2025-03-16,Zoya Khan,Smartwatch Series 5,Electronics,1,21999,21999,South,Credit Card,Completed
ORD-1038,2025-03-18,Kunal Arora,"USB-C Hub, 8-in-1",Accessories,6,2950,17700,North,Debit Card,Completed
ORD-1039,2025-03-20,Maya Krishnan,Smart LED Desk Lamp,Furniture,2,3100,6200,South,UPI,Completed
ORD-1040,2025-03-22,Varun Sethi,Noise-Cancelling Headphones,Electronics,3,15999,47997,West,Credit Card,Completed
ORD-1041,2025-03-24,Isha Malhotra,Power Bank 20000mAh,Accessories,4,2400,9600,East,UPI,Shipped
ORD-1042,2025-03-26,Rajesh Nair,Laptop Backpack 30L,Accessories,2,3600,7200,South,Debit Card,Completed
ORD-1043,2025-03-28,Pallavi Joshi,Tablet Stand Aluminum,Accessories,,1450,7250,West,UPI,Completed
ORD-1044,2025-03-30,Tushar Kapoor,UltraBook Pro 14,Electronics,1,84999,84999,North,Credit Card,Completed
ORD-1045,2025-04-02,Simran Kaur,Wireless Mechanical Keyboard,Electronics,4,4200,16800,North,Credit Card,Completed
ORD-1046,2025-04-04,Akash Patel,Standing Desk Converter,Furniture,1,18900,18900,West,Net Banking,Completed
ORD-1047,2025-04-06,Lakshmi Menon,Cable Organizer Kit,Accessories,15,650,9750,South,UPI,Completed
ORD-1048,2025-04-08,Ritesh Sharma,Webcam HD 1080p,Electronics,2,3800,7600,East,Debit Card,Completed
ORD-1049,2025-04-10,Swati Deshmukh,4K Monitor 27-inch,Electronics,3,28500,85500,West,Credit Card,Completed
ORD-1050,2025-04-12,Omkar Kulkarni,Ergonomic Mesh Chair,Furniture,2,12500,25000,South,UPI,Completed
ORD-1051,2025-04-14,Sanya Roy,Wireless Mouse Pro,Electronics,6,1950,11700,East,Debit Card,Completed
ORD-1052,2025-04-16,Mohit Gupta,Smartwatch Series 5,Electronics,2,21999,43998,North,Credit Card,Completed
ORD-1053,2025-04-18,Divya Iyer,Executive Office Desk,Furniture,1,24500,24500,South,Net Banking,Shipped
ORD-1054,2025-04-20,Nitin Verma,Power Bank 20000mAh,Accessories,7,TBD,16800,West,UPI,Completed
ORD-1055,2025-04-22,Aishwarya Rao,Noise-Cancelling Headphones,Electronics,2,15999,31998,North,Credit Card,Completed
ORD-1056,2025-04-24,Kishore Nair,Stainless Steel Flask,Accessories,9,850,7650,South,UPI,Completed
ORD-1057,2025-04-26,Reema Chatterjee,Smart LED Desk Lamp,Furniture,5,3100,15500,East,Debit Card,Completed
ORD-1058,2025-04-28,Saurabh Bansal,UltraBook Pro 14,Electronics,1,84999,84999,West,Credit Card,Completed
ORD-1059,2025-04-30,Aarti Singh,Leather Laptop Sleeve,Accessories,3,1750,5250,North,UPI,Returned
ORD-1060,2025-05-02,Prateek Jain,Bluetooth Speaker Mini,Electronics,5,3400,17000,East,Credit Card,Completed
ORD-1061,2025-05-04,Kritika Sharma,Laptop Backpack 30L,Accessories,4,3600,14400,West,UPI,Completed
ORD-1062,2025-05-06,Yash Agrawal,4K Monitor 27-inch,Electronics,1,28500,28500,North,Net Banking,Completed
ORD-1063,2025-05-08,Vandana Pillai,Standing Desk Converter,Furniture,2,18900,37800,South,Credit Card,Completed
ORD-1064,2025-05-10,Arpit Mehta,Wireless Mechanical Keyboard,Electronics,5,4200,21000,West,UPI,Completed
ORD-1065,2025-05-12,Shreya Sen,Webcam HD 1080p,Electronics,3,3800,11400,East,Debit Card,Completed
ORD-1066,2025-05-14,Dhruv Kapoor,"USB-C Hub, 8-in-1",Accessories,5,2950,14750,North,Credit Card,Completed
ORD-1067,2025-05-16,Radhika Menon,Ergonomic Mesh Chair,Furniture,4,12500,50000,South,Net Banking,Completed
ORD-1068,2025-05-18,Ankur Desai,Smartwatch Series 5,Electronics,1,21999,21999,West,UPI,Completed
ORD-1069,2025-05-20,Garima Verma,Noise-Cancelling Headphones,Electronics,2,15999,31998,North,Credit Card,Completed
ORD-1070,2025-05-22,Sandeep Yadav,Tablet Stand Aluminum,Accessories,8,1450,11600,East,Debit Card,Completed
ORD-1071,2025-05-24,Komal Bhat,Executive Office Desk,Furniture,1,24500,24500,,UPI,Completed
ORD-1072,2025-05-26,Vikash Kumar,Wireless Mouse Pro,Electronics,10,1950,19500,North,Credit Card,Completed
ORD-1073,2025-05-28,Nandini Iyer,UltraBook Pro 14,Electronics,1,84999,84999,South,Credit Card,Completed
ORD-1074,2025-05-30,Parth Patel,Power Bank 20000mAh,Accessories,6,2400,14400,West,UPI,Completed
ORD-1075,2025-06-02,Tanisha Roy,Smart LED Desk Lamp,Furniture,3,3100,9300,East,Debit Card,Completed
ORD-1076,2025-06-04,Raghav Arora,4K Monitor 27-inch,Electronics,2,28500,57000,North,Credit Card,Completed
ORD-1077,2025-06-06,Meghna Joshi,Stainless Steel Flask,Accessories,12,850,10200,South,UPI,Completed
ORD-1078,2025-06-08,Tarun Saxena,Leather Laptop Sleeve,Accessories,6,1750,10500,West,Debit Card,Completed
ORD-1079,2025-06-10,Vidya Krishnan,Standing Desk Converter,Furniture,1,18900,18900,South,Net Banking,Completed
ORD-1080,2025-06-12,Shubham Gupta,Bluetooth Speaker Mini,Electronics,4,3400,13600,East,UPI,Completed
ORD-1081,2025-06-14,Priyanka Nair,Wireless Mechanical Keyboard,Electronics,3,4200,12600,North,Credit Card,Completed
ORD-1082,2025-06-16,Kartik Sharma,Noise-Cancelling Headphones,Electronics,3,15999,47997,West,Credit Card,Completed
ORD-1083,2025-06-18,Anjali Reddy,Cable Organizer Kit,Accessories,10,650,6500,South,UPI,Completed
ORD-1084,2025-06-20,Rohit Choudhary,Ergonomic Mesh Chair,Furniture,2,12500,25000,East,Net Banking,Shipped
ORD-1085,2025-06-22,Sonali Mishra,Smartwatch Series 5,Electronics,3,21999,65997,North,Credit Card,Completed
ORD-1086,2025-06-24,Aman Tiwari,Laptop Backpack 30L,Accessories,5,3600,18000,West,Debit Card,Completed
ORD-1087,2025-06-26,Heena Khan,Webcam HD 1080p,Electronics,2,3800,7600,South,UPI,Completed
ORD-1088,2025-06-28,Jatin Malhotra,UltraBook Pro 14,Electronics,2,84999,169998,North,Credit Card,Completed
ORD-1089,2025-06-30,Roshni Sen,Executive Office Desk,furniture,1,24500,24500,East,Net Banking,Completed
ORD-1090,2025-07-02,Mayank Desai,4K Monitor 27-inch,Electronics,2,28500,57000,West,Credit Card,Completed
ORD-1003,2025-01-06,José García,Wireless Mechanical Keyboard,Electronics,3,4200,12600,West,Credit Card,Completed
ORD-1015,2025-01-30,Neha Kapoor,UltraBook Pro 14,Electronics,1,84999,84999,West,Credit Card,Completed
ORD-1028,2025-02-26,Gaurav Khanna,Webcam HD 1080p,Electronics,4,3800,15200,North,UPI,Completed
ORD-1044,2025-03-30,Tushar Kapoor,UltraBook Pro 14,Electronics,1,84999,84999,North,Credit Card,Completed
ORD-1062,2025-05-06,Yash Agrawal,4K Monitor 27-inch,Electronics,1,28500,28500,North,Net Banking,Completed
ORD-1091,2025-07-04,,Power Bank 20000mAh,Accessories,4,2400,,South,UPI,Completed
ORD-1092,2025-07-06,Kiran Verma,Smart LED Desk Lamp,Furniture,2,3100,6200, south ,Credit Card,Completed
ORD-1093,2025-07-08,Arnav Mehta,"USB-C Hub, 8-in-1",Accessories,7,2950,20650,North,UPI,Completed
ORD-1094,2025-07-10,Suhani Patel,Wireless Mouse Pro,Electronics,4,1950,7800,East,Debit Card,Completed
ORD-1095,2025-07-12,Hemant Kulkarni,Stainless Steel Flask,Accessories,6,850,5100,West,UPI,Completed`;

export function loadSampleDataset(): Dataset {
  const { dataset } = parseCsvString(SAMPLE_SALES_CSV, {
    fileName: 'sample-sales-data.csv',
    fileSize: new Blob([SAMPLE_SALES_CSV]).size,
    isSample: true,
  });
  return dataset;
}
