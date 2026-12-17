/* ============================================================================
 * /js/components/line-animation.js — the church's one-line drawing (D-044)
 * ----------------------------------------------------------------------------
 * The owner's animation: a single line draws a picture from left to right;
 * when it is finished, the other end follows and erases it while the next
 * picture's line comes in from the left, and the last hands back to the
 * first, forever. A gold glow rides the pen tip. It plays only while on
 * screen; with reduced motion the first picture is shown still.
 * DATA is traced from the IRD artwork by the owner's tracer (1920×1080
 * viewBox): edit the drawings there, not here. The church-name drawing was
 * left out at the owner's request (2026-12-17); «logo» and «man» remain.
 * Styles: css/components/line-animation.css.
 *
 * Usage:
 *   <div class="ird-line" data-ird-line></div>
 *   <script type="module" src="/js/components/line-animation.js"></script>
 *   Optional: data-slides="logo,man" (order), data-speed="1", data-glow="false",
 *   data-bleed: in a box wider than 16:9 the drawings keep their size in the
 *   middle and the line runs on, straight, to the box's edges (it is rebuilt
 *   when the box is resized).
 *   From JS: mountLineAnimation(el, { slides: ['logo'], speed: 1.2, bleed: true })
 *            → { play(), pause(), seek(s), destroy(), duration }
 * ========================================================================== */

const DATA = {"viewBox":[1920,1080],"slides":[{"id":"logo","d":"M-140.0 799.2 L-106.4 800.3 L-73.2 803.6 L-33.6 809.7 L35.6 823.5 L60.9 827.9 L89.1 830.9 L112.4 830.9 L130.1 828.9 L147.6 824.7 L160.0 820.2 L178.5 811.8 L192.5 806.2 L223.5 795.0 L269.2 780.5 L286.7 776.2 L323.5 769.0 L351.8 766.0 L399.8 766.0 L422.2 768.3 L452.9 775.1 L467.2 779.7 L479.8 784.5 L520.5 803.6 L545.6 813.5 L574.5 821.6 L602.7 825.9 L623.6 827.1 L641.6 827.1 L661.1 825.8 L686.3 822.4 L711.2 816.8 L724.1 812.8 L741.0 806.5 L755.9 799.5 L767.7 792.9 L781.3 783.6 L786.9 778.6 L799.5 765.7 L805.4 757.1 L811.0 746.5 L812.3 742.2 L814.0 730.3 L815.3 716.9 L815.3 551.9 L816.1 539.9 L816.1 353.9 L820.1 330.2 L823.9 318.9 L829.9 306.8 L836.9 295.3 L850.2 279.0 L861.8 267.3 L870.9 259.5 L881.7 251.5 L891.9 245.1 L906.6 237.5 L916.2 233.3 L928.8 228.5 L947.5 222.9 L974.0 217.8 L994.9 215.9 L1009.9 215.6 L1033.8 216.3 L1056.2 218.9 L1073.8 222.3 L1082.5 224.7 L1099.6 230.4 L1110.7 234.9 L1124.1 241.6 L1144.4 254.3 L1156.0 263.9 L1165.8 273.2 L1175.5 284.6 L1181.6 293.1 L1189.1 306.1 L1195.3 319.8 L1198.4 328.2 L1200.3 335.5 L1202.9 354.8 L1203.4 362.3 L1203.4 482.3 L1204.2 494.2 L1204.2 516.7 L1203.4 528.7 L1203.4 600.7 L1202.7 612.7 L1202.7 662.2 L1201.5 681.6 L1199.4 693.5 L1195.8 704.9 L1189.0 721.6 L1180.6 737.5 L1174.1 747.5 L1166.0 758.3 L1153.2 773.1 L1139.8 785.0 L1116.8 801.8 L1099.8 811.5 L1080.5 819.7 L1069.1 823.3 L1058.9 825.9 L1045.7 828.6 L1029.4 831.0 L1004.0 833.1 L987.5 833.1 L965.0 831.8 L936.8 827.8 L894.4 818.3 L880.0 813.9 L873.0 811.2 L869.4 808.6 L867.6 804.5 L867.6 801.5 L869.4 794.2 L870.4 791.4 L872.2 789.0 L882.2 779.9 L889.6 775.0 L901.7 768.9 L918.4 762.2 L966.2 744.5 L985.2 735.5 L994.2 730.0 L1001.0 724.2 L1006.7 717.3 L1009.7 710.4 L1010.8 703.0 L1010.3 698.6 L1007.6 693.2 L1003.2 689.2 L993.5 685.3 L963.1 677.0 L956.0 674.5 L951.0 671.2 L949.2 668.8 L948.3 666.0 L948.3 663.0 L949.2 658.6 L950.6 654.4 L952.2 651.8 L977.2 628.1 L982.1 620.5 L984.2 613.4 L985.6 593.9 L985.6 473.9 L984.8 454.5 L983.9 448.6 L982.5 446.0 L978.3 444.5 L928.8 444.2 L922.8 443.5 L920.0 442.5 L918.1 440.2 L917.0 432.8 L917.0 417.8 L917.6 411.9 L918.7 407.5 L920.9 405.6 L929.8 404.3 L971.8 404.2 L979.2 403.5 L982.1 402.7 L983.2 401.7 L984.7 397.5 L985.6 382.6 L985.6 327.1 L986.8 312.1 L987.7 309.3 L988.8 308.2 L993.0 306.9 L1000.5 306.3 L1026.0 306.7 L1031.9 307.9 L1034.0 309.9 L1035.4 327.8 L1035.4 393.8 L1036.2 399.7 L1037.8 402.2 L1040.4 403.6 L1044.9 404.2 L1083.9 404.3 L1097.3 405.4 L1100.2 406.1 L1102.5 408.0 L1104.2 415.2 L1104.7 424.2 L1103.8 437.7 L1103.0 440.6 L1101.0 442.8 L1098.2 443.7 L1093.7 444.2 L1044.3 444.4 L1039.8 445.2 L1037.3 446.7 L1036.4 447.9 L1035.4 453.8 L1035.4 548.3 L1034.6 560.3 L1034.6 600.8 L1033.5 614.2 L1031.9 621.5 L1030.0 625.6 L1027.4 629.3 L1017.4 640.4 L1015.2 644.4 L1014.1 648.7 L1014.1 653.2 L1015.5 657.5 L1018.1 661.1 L1021.8 663.7 L1028.6 666.7 L1040.1 670.3 L1048.8 672.4 L1069.5 676.0 L1079.6 678.9 L1085.7 683.3 L1089.5 687.9 L1090.9 690.5 L1092.4 697.9 L1092.3 703.9 L1091.0 711.2 L1087.8 719.7 L1076.8 737.5 L1059.0 761.7 L1052.3 771.6 L1049.1 778.4 L1047.7 784.2 L1047.7 787.2 L1049.3 793.0 L1056.4 802.5 L1062.9 808.7 L1070.6 813.3 L1080.4 817.0 L1093.6 819.9 L1107.0 821.6 L1135.4 823.8 L1157.9 824.8 L1175.9 824.8 L1202.8 822.9 L1223.6 820.0 L1241.3 816.7 L1284.9 805.6 L1328.2 793.2 L1356.0 787.2 L1376.8 784.6 L1405.3 783.4 L1430.7 785.4 L1449.8 789.4 L1464.0 794.0 L1475.1 798.5 L1526.4 823.5 L1541.6 829.8 L1548.8 832.0 L1559.1 834.1 L1572.5 835.4 L1592.0 834.3 L1606.8 832.2 L1636.0 825.5 L1664.7 816.6 L1701.2 802.9 L1752.1 780.9 L1767.2 775.1 L1778.5 772.0 L1789.8 769.7 L1801.2 768.4 L1814.0 767.7 L1836.2 768.5 L1861.9 771.6 L1885.9 775.7 L1950.4 788.4 L1989.6 794.5 L2024.5 798.0 L2060.0 799.2","strokeWidth":6.5,"marks":[],"enterAt":0.027529,"exitAt":0.972496,"finishAt":0.940724,"lengthPx":5186.8},{"id":"man","d":"M-140.0 799.2 L-127.9 799.5 L-114.1 800.6 L-89.5 804.6 L-64.2 811.4 L-50.3 816.3 L-36.8 821.8 L-12.4 833.5 L12.5 847.5 L36.3 862.4 L90.9 898.3 L118.9 914.9 L134.7 922.7 L149.1 928.6 L162.2 932.6 L175.3 935.3 L187.2 936.3 L197.8 936.1 L219.1 933.0 L234.0 931.8 L259.1 928.6 L265.1 928.5 L269.5 927.6 L278.5 927.3 L282.9 926.4 L290.4 926.4 L296.3 925.3 L308.3 925.2 L314.2 924.2 L363.7 924.2 L371.1 925.3 L378.6 925.3 L396.4 927.6 L427.3 933.1 L478.7 943.9 L509.8 948.3 L523.3 948.4 L529.2 949.2 L533.6 948.4 L551.6 948.3 L556.0 947.4 L562.0 947.2 L566.4 946.3 L570.9 946.2 L591.5 942.5 L610.4 937.8 L627.4 932.1 L639.8 926.8 L653.9 918.3 L665.9 909.3 L680.8 894.5 L692.8 879.2 L700.3 871.8 L706.5 867.6 L710.9 866.9 L715.1 868.2 L720.4 873.5 L735.7 893.9 L742.7 899.4 L746.6 901.6 L752.2 903.8 L766.9 906.5 L772.9 906.4 L777.3 905.5 L783.3 905.4 L789.2 904.4 L799.7 904.4 L802.5 905.4 L803.9 908.0 L804.1 912.5 L801.1 924.0 L798.7 938.8 L799.2 943.3 L799.9 944.6 L802.1 946.5 L809.5 948.1 L813.9 948.4 L824.3 950.2 L880.3 966.4 L915.2 975.2 L947.6 981.3 L972.7 984.7 L978.7 984.8 L984.6 985.8 L995.1 985.8 L1001.0 986.9 L1020.5 986.9 L1026.4 985.9 L1033.9 985.7 L1048.6 982.9 L1057.3 980.6 L1065.5 977.1 L1071.6 972.7 L1075.9 968.5 L1079.3 963.5 L1081.0 959.4 L1083.9 946.2 L1083.8 937.2 L1081.6 922.4 L1075.3 894.7 L1073.0 887.6 L1071.0 885.3 L1061.0 882.5 L1056.9 880.6 L1052.1 877.0 L1047.2 871.3 L1042.6 863.7 L1030.4 836.3 L1029.2 831.9 L1030.9 837.4 L1037.4 852.5 L1047.1 872.8 L1049.8 879.8 L1050.4 884.2 L1049.8 887.2 L1046.2 891.9 L1045.0 892.7 L1042.0 892.9 L1038.0 890.9 L1031.3 885.0 L1026.1 879.5 L1018.6 868.3 L1011.6 851.8 L1009.1 847.3 L1011.3 851.2 L1020.3 873.5 L1022.4 880.6 L1022.9 885.1 L1021.8 889.4 L1017.2 893.0 L1015.7 893.3 L1012.8 892.7 L1010.2 891.1 L1003.6 883.0 L989.9 861.5 L986.7 853.2 L984.0 843.1 L984.0 840.7 L984.1 843.7 L986.5 852.3 L988.4 864.1 L988.8 868.6 L988.4 873.1 L987.2 875.8 L983.1 880.1 L980.1 880.4 L976.0 878.6 L973.7 876.7 L969.3 870.7 L966.7 865.3 L959.5 844.0 L955.1 834.5 L949.6 827.4 L943.8 822.7 L935.7 813.9 L933.7 808.3 L931.4 798.0 L928.9 792.6 L920.5 784.1 L891.2 763.3 L887.3 758.8 L887.3 755.9 L890.1 752.5 L919.1 733.8 L922.4 730.8 L923.2 729.6 L923.2 728.1 L922.0 727.2 L920.6 727.1 L914.6 727.6 L903.2 731.1 L878.0 740.7 L870.7 742.4 L866.2 742.5 L863.3 741.9 L859.3 739.9 L853.3 735.4 L835.2 719.6 L791.4 683.4 L777.0 670.2 L772.3 666.5 L744.7 639.0 L733.2 625.2 L720.9 608.2 L712.6 594.0 L705.6 577.4 L700.1 558.8 L696.4 539.7 L696.2 535.2 L695.2 529.3 L695.1 523.3 L694.1 517.4 L694.1 461.9 L695.2 454.5 L695.2 447.0 L697.5 432.2 L701.5 414.7 L703.6 407.5 L708.2 396.4 L717.1 380.8 L725.8 370.5 L730.0 366.3 L738.0 359.5 L750.0 350.5 L765.5 341.4 L781.6 333.4 L826.9 313.6 L832.6 312.0 L837.1 311.9 L840.0 312.8 L845.4 317.9 L863.1 342.2 L873.6 354.9 L886.3 367.6 L893.5 373.0 L896.3 374.1 L902.2 374.7 L909.6 373.5 L915.1 371.2 L918.2 368.0 L918.5 365.1 L913.7 354.1 L912.1 348.3 L912.2 345.4 L912.7 344.0 L913.9 343.1 L915.4 343.4 L917.8 345.1 L929.0 361.0 L937.7 369.3 L945.2 374.3 L954.7 378.5 L964.9 381.1 L969.4 381.6 L975.3 381.2 L982.4 378.8 L987.3 375.4 L996.5 363.5 L998.8 361.6 L1001.6 360.5 L1006.0 360.9 L1014.5 363.8 L1023.3 365.3 L1026.3 364.9 L1028.7 363.2 L1029.9 358.9 L1031.3 341.1 L1034.4 332.6 L1038.5 326.4 L1048.1 316.9 L1056.0 310.0 L1059.0 304.8 L1059.2 301.9 L1058.6 300.5 L1055.8 297.0 L1049.5 293.0 L1010.7 277.1 L994.5 269.2 L982.9 262.2 L972.3 254.0 L963.7 245.6 L955.8 234.7 L950.4 224.0 L944.8 208.5 L942.1 196.8 L941.8 181.8 L942.2 178.9 L944.1 174.8 L948.5 168.7 L955.7 163.5 L972.5 153.7 L981.0 150.6 L989.8 148.9 L1001.8 148.9 L1007.7 150.0 L1013.7 150.3 L1025.4 152.9 L1040.8 158.5 L1047.6 161.9 L1054.8 167.2 L1065.4 177.8 L1070.6 185.1 L1079.5 202.5 L1082.3 209.4 L1084.4 216.6 L1087.2 229.8 L1087.1 250.8 L1084.7 264.0 L1082.1 274.2 L1079.8 281.3 L1078.2 283.8 L1074.0 285.1 L1068.1 283.9 L1037.4 272.1 L1017.5 265.5 L1010.2 263.7 L995.4 261.3 L984.9 261.0 L974.5 262.3 L961.7 266.5 L951.0 271.7 L948.0 272.3 L945.2 271.5 L944.0 268.9 L944.0 258.4 L943.2 253.9 L940.9 246.8 L937.9 243.6 L933.5 242.5 L929.2 243.6 L925.4 245.9 L918.7 252.0 L916.0 253.1 L911.7 252.6 L909.9 250.3 L909.6 245.8 L910.7 238.4 L916.9 215.3 L919.1 209.7 L919.8 205.4 L919.0 209.8 L912.6 228.2 L894.9 261.2 L892.1 264.7 L884.8 270.0 L877.1 274.6 L861.0 282.7 L858.6 284.5 L857.3 287.1 L857.0 290.1 L857.8 294.5 L864.4 309.6 L872.2 324.1 L884.9 344.4 L896.6 360.0 L907.4 372.5 L917.0 382.0 L926.4 389.4 L937.8 396.6 L944.7 399.4 L954.9 402.0 L969.9 402.1 L987.4 398.1 L994.5 395.7 L1013.9 387.7 L1018.1 386.3 L1027.0 384.6 L1032.7 386.3 L1039.0 390.4 L1046.8 401.3 L1052.2 413.7 L1054.5 420.8 L1060.5 447.1 L1065.0 479.7 L1066.3 494.5 L1069.5 519.7 L1069.6 524.2 L1073.1 550.9 L1077.6 575.9 L1080.2 586.1 L1084.9 600.3 L1090.5 614.2 L1101.7 635.4 L1118.8 660.0 L1145.4 694.4 L1147.9 698.1 L1150.2 703.6 L1149.9 706.6 L1148.9 707.7 L1132.6 718.2 L1124.2 726.7 L1118.9 735.8 L1115.6 744.1 L1114.9 747.0 L1114.9 750.0 L1116.7 752.2 L1131.0 756.4 L1140.4 761.1 L1143.9 764.0 L1149.9 770.6 L1152.4 776.1 L1154.9 784.7 L1157.7 800.9 L1157.9 805.4 L1159.4 812.7 L1162.4 819.6 L1164.8 823.4 L1168.6 825.7 L1174.5 827.1 L1178.9 826.5 L1183.0 824.8 L1184.4 822.2 L1185.8 816.4 L1185.2 810.4 L1185.2 801.4 L1185.7 798.5 L1188.1 794.7 L1190.7 793.3 L1192.2 793.1 L1196.6 793.9 L1221.3 804.7 L1229.7 807.7 L1251.5 813.4 L1276.5 818.3 L1280.7 819.8 L1282.4 822.2 L1282.4 823.7 L1280.4 825.8 L1274.6 827.2 L1270.1 827.2 L1240.5 822.9 L1233.0 823.0 L1230.4 824.2 L1229.6 825.5 L1229.7 828.4 L1231.1 831.1 L1248.2 851.9 L1258.7 868.3 L1263.5 879.2 L1266.4 890.9 L1267.7 901.2 L1265.9 910.0 L1263.9 915.7 L1261.3 921.1 L1258.0 926.1 L1250.6 933.6 L1242.0 939.5 L1234.1 943.8 L1225.8 947.3 L1214.5 951.1 L1189.5 956.1 L1180.6 957.2 L1174.6 957.2 L1168.7 958.3 L1150.7 958.3 L1144.8 957.3 L1138.8 957.1 L1127.1 954.9 L1117.2 951.5 L1111.2 947.0 L1109.3 944.7 L1107.7 940.5 L1107.1 937.6 L1107.0 930.1 L1108.1 924.2 L1108.1 900.2 L1104.2 879.6 L1101.8 870.9 L1097.8 861.2 L1089.3 845.4 L1076.5 828.7 L1054.3 806.5 L1030.4 786.0 L1022.1 779.7 L995.6 757.7 L983.9 746.0 L976.1 735.0 L973.5 729.6 L972.7 725.2 L973.4 722.3 L974.4 721.3 L977.3 720.5 L986.1 722.3 L1013.2 730.7 L1050.9 740.7 L1058.2 742.1 L1059.7 741.8 L1060.7 740.9 L1060.9 739.4 L1059.3 736.9 L1043.0 726.4 L1034.8 719.8 L1024.3 709.1 L1015.0 695.6 L1011.0 687.5 L1005.3 672.1 L1002.5 660.4 L999.1 641.2 L998.0 626.3 L996.9 620.4 L996.9 602.5 L995.8 595.1 L995.8 575.6 L996.9 569.7 L996.9 556.2 L997.9 550.3 L998.0 544.3 L999.9 534.0 L1001.5 531.4 L1002.7 530.7 L1004.2 530.6 L1005.5 531.2 L1007.0 533.7 L1008.9 544.0 L1009.1 550.0 L1010.0 554.4 L1010.2 567.9 L1011.2 573.8 L1011.2 584.3 L1012.2 590.2 L1012.4 597.7 L1013.3 602.1 L1013.6 608.1 L1017.0 627.3 L1019.7 635.8 L1022.9 644.2 L1029.6 654.1 L1033.9 658.3 L1038.8 661.7 L1042.8 663.8 L1052.9 666.5 L1064.9 666.5 L1075.3 664.7 L1083.9 662.3 L1129.9 644.1 L1147.0 638.5 L1163.0 634.8 L1182.3 632.3 L1191.3 632.5 L1195.7 633.4 L1201.7 633.5 L1210.6 634.6 L1235.6 639.3 L1287.6 653.5 L1319.6 661.4 L1338.7 665.3 L1374.2 670.8 L1380.2 670.9 L1393.5 673.1 L1401.0 673.1 L1406.9 674.2 L1415.9 674.2 L1421.8 675.3 L1435.3 675.3 L1441.1 676.4 L1528.1 676.4 L1534.0 675.4 L1553.5 675.3 L1559.4 674.2 L1574.4 674.2 L1580.3 673.1 L1593.8 673.0 L1599.7 672.0 L1608.7 672.0 L1614.6 670.9 L1625.1 670.9 L1631.0 669.8 L1641.5 669.7 L1645.9 668.8 L1654.9 668.7 L1660.8 667.6 L1668.3 667.6 L1674.2 666.5 L1681.7 666.5 L1687.6 665.4 L1696.6 665.3 L1701.0 664.4 L1710.0 664.2 L1714.2 663.5 L1725.0 663.4 L1735.7 664.3 L1748.9 666.7 L1763.4 670.9 L1777.8 676.5 L1793.6 684.0 L1822.8 700.6 L1879.7 736.8 L1904.8 752.0 L1931.0 766.2 L1955.3 777.3 L1980.8 786.7 L1995.0 790.8 L2007.7 793.8 L2034.2 797.9 L2060.0 799.2","strokeWidth":5.75,"marks":[],"enterAt":0.02166,"exitAt":0.978236,"finishAt":0.944895,"lengthPx":6824.3}],"speedPxPerSecond":520};

const SVG_NS = 'http://www.w3.org/2000/svg';
const GLOW_RADIUS = 34;      // px in viewBox units
const HANDOFF = 600;         // px of the old string still on screen when the next one enters

/** Gentle acceleration, constant middle, gentle deceleration (0..1 -> 0..1). */
function ease(u, a = 0.14) {
  u = Math.min(1, Math.max(0, u));
  const v = 1 / (1 - a);
  if (u < a) return (0.5 * v * u * u) / a;
  if (u > 1 - a) {
    const w = 1 - u;
    return 1 - (0.5 * v * w * w) / a;
  }
  return 0.5 * v * a + v * (u - a);
}

/** Time at which f(t) first reaches target (f is non-decreasing). */
function solve(f, target, lo, hi) {
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (f(mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * A drawing whose line reaches further: a straight lead-in from x = left to
 * its first point and a lead-out from its last point to x = right (viewBox
 * units), at the same heights. Its timing marks keep their places on the
 * drawing; the line now enters and leaves at the edges of the box.
 */
function extend(data, left, right, edge) {
  const first = data.d.match(/^M(-?[\d.]+) (-?[\d.]+)/);
  const last = data.d.match(/L(-?[\d.]+) (-?[\d.]+)$/);
  if (!first || !last) return data;
  const [x0, y0] = [Number(first[1]), Number(first[2])];
  const [x1, y1] = [Number(last[1]), Number(last[2])];
  const a = Math.max(0, x0 - left);
  const b = Math.max(0, right - x1);
  if (!a && !b) return data;
  const L0 = data.lengthPx;
  const L1 = L0 + a + b;
  const moved = (f) => (f * L0 + a) / L1;
  return {
    ...data,
    d: `M${(x0 - a).toFixed(1)} ${y0} L${x0} ${y0}${data.d.slice(first[0].length)}${b ? ` L${(x1 + b).toFixed(1)} ${y1}` : ''}`,
    lengthPx: L1,
    enterAt: a ? edge / L1 : moved(data.enterAt),
    exitAt: b ? (L1 - edge) / L1 : moved(data.exitAt),
    finishAt: moved(data.finishAt),
    marks: (data.marks || []).map((m) => ({ ...m, at: moved(m.at) })),
  };
}

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

/**
 * Build the schedule for the chosen drawings. Lengths are measured on the real SVG paths so
 * timing stays exact in every browser.
 */
function schedule(slides, pxPerSecond) {
  const s = slides.map((sl) => {
    const L = sl.path.getTotalLength();
    const drawSeconds = L / pxPerSecond;
    const head = (tt) => L * ease(tt / drawSeconds);
    const finish = solve(head, sl.data.finishAt * L, 0, drawSeconds);
    const tail = (tt) => L * ease((tt - finish) / drawSeconds);
    return { ...sl, L, drawSeconds, head, tail, finish };
  });

  const start = [-solve(s[0].head, s[0].data.enterAt * s[0].L - GLOW_RADIUS - 4, 0, s[0].drawSeconds)];
  for (let k = 1; k < s.length; k += 1) {
    const prev = s[k - 1];
    const next = s[k];
    const prevTail = solve(prev.tail, Math.max(0, prev.data.exitAt * prev.L - HANDOFF), prev.finish, 1e4);
    const nextIn = solve(next.head, next.data.enterAt * next.L, 0, next.drawSeconds);
    start.push(start[k - 1] + prevTail - nextIn);
  }
  const last = s[s.length - 1];
  const lastGone = solve(last.tail, last.data.exitAt * last.L + last.data.strokeWidth, last.finish, 1e4);
  const loop = start[start.length - 1] + lastGone;
  s.forEach((sl, k) => { sl.start = start[k]; });
  return { slides: s, loop };
}

export function mountLineAnimation(container, options = {}) {
  const opts = { slides: DATA.slides.map((s) => s.id), speed: 1, glow: true, bleed: false };
  Object.entries(options).forEach(([k, v]) => { if (v !== undefined) opts[k] = v; });
  let chosen = opts.slides
    .map((id) => DATA.slides.find((s) => s.id === id))
    .filter(Boolean);
  if (!chosen.length) throw new Error(`line-animation: no drawings match "${opts.slides.join(',')}"`);

  const [vw, vh] = DATA.viewBox;
  // The visible stretch of the line, in viewBox units. With bleed, a box
  // wider than 16:9 shows more of it on both sides of the centred drawing.
  let xMin = 0;
  let xMax = vw;
  if (opts.bleed) {
    const box = container.getBoundingClientRect();
    if (box.width && box.height) {
      const half = box.width / (box.height / vh) / 2;
      xMin = Math.min(0, vw / 2 - half);
      xMax = Math.max(vw, vw / 2 + half);
    }
    const EDGE = 24;
    chosen = chosen.map((d) => extend(d, xMin - EDGE, xMax + EDGE, EDGE));
  }
  const svg = el('svg', {
    class: 'ird-line__svg',
    viewBox: `0 0 ${vw} ${vh}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label': 'Iglesia Restauración Divina',
  });
  const defs = el('defs');
  const gradId = `ird-line-glow-${Math.random().toString(36).slice(2, 8)}`;
  const grad = el('radialGradient', { id: gradId });
  grad.append(
    el('stop', { offset: '0', class: 'ird-line__glow-stop ird-line__glow-stop--core' }),
    el('stop', { offset: '1', class: 'ird-line__glow-stop ird-line__glow-stop--edge' }),
  );
  defs.append(grad);
  svg.append(defs);

  const slides = chosen.map((data) => {
    const group = el('g', { class: `ird-line__slide ird-line__slide--${data.id}` });
    const glow = el('circle', { class: 'ird-line__glow', r: GLOW_RADIUS, fill: `url(#${gradId})`, visibility: 'hidden' });
    const path = el('path', {
      class: 'ird-line__path',
      d: data.d,
      'stroke-width': data.strokeWidth,
      visibility: 'hidden',
    });
    const marks = (data.marks || []).map((m) => {
      const node = m.type === 'dot'
        ? el('circle', { class: 'ird-line__mark ird-line__mark--dot', cx: m.cx, cy: m.cy, r: m.r })
        : el('path', { class: 'ird-line__mark ird-line__mark--stroke', d: m.d, 'stroke-width': data.strokeWidth * 0.8 });
      node.setAttribute('visibility', 'hidden');
      return { node, at: m.at };
    });
    group.append(glow, path, ...marks.map((m) => m.node));
    svg.append(group);
    return { data, group, glow, path, marks };
  });
  container.append(svg);

  const { slides: timeline, loop } = schedule(slides, DATA.speedPxPerSecond);
  const offsets = [0, -loop, loop];

  function draw(t) {
    timeline.forEach((sl) => {
      let span = null;
      for (const off of offsets) {
        const tt = t + off - sl.start;
        if (tt <= 0) continue;
        const head = sl.head(tt);
        const tail = sl.tail(tt);
        if (tail < sl.L - 0.5 && head - tail > 0.5) { span = { head, tail }; break; }
      }
      if (!span) {
        sl.path.setAttribute('visibility', 'hidden');
        sl.glow.setAttribute('visibility', 'hidden');
        sl.marks.forEach((m) => m.node.setAttribute('visibility', 'hidden'));
        return;
      }
      const { head, tail } = span;
      sl.path.setAttribute('visibility', 'visible');
      sl.path.setAttribute('stroke-dasharray', `${head - tail} ${sl.L * 2}`);
      sl.path.setAttribute('stroke-dashoffset', `${-tail}`);

      // pen-tip glow while the head is drawing on screen
      if (opts.glow && head < sl.L) {
        const p = sl.path.getPointAtLength(head);
        const onScreen = p.x > xMin - GLOW_RADIUS && p.x < xMax + GLOW_RADIUS;
        sl.glow.setAttribute('visibility', onScreen ? 'visible' : 'hidden');
        sl.glow.setAttribute('cx', p.x);
        sl.glow.setAttribute('cy', p.y);
      } else {
        sl.glow.setAttribute('visibility', 'hidden');
      }

      // i-dots / accents appear as the pen passes their letter, and leave with it
      sl.marks.forEach((m) => {
        const s = m.at * sl.L;
        m.node.setAttribute('visibility', head >= s && tail < s ? 'visible' : 'hidden');
      });
    });
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  let playing = false;
  let clock = 0;          // seconds into the loop
  let last = 0;

  function frame(now) {
    if (!playing) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    clock = (clock + dt * opts.speed) % loop;
    draw(clock);
    raf = requestAnimationFrame(frame);
  }

  function showStill() {
    // reduced motion: show the first drawing complete, no movement
    const sl = timeline[0];
    timeline.forEach((s) => { s.path.setAttribute('visibility', 'hidden'); s.glow.setAttribute('visibility', 'hidden'); });
    sl.path.setAttribute('visibility', 'visible');
    sl.path.removeAttribute('stroke-dasharray');
    sl.path.removeAttribute('stroke-dashoffset');
    sl.marks.forEach((m) => m.node.setAttribute('visibility', 'visible'));
  }

  const api = {
    duration: loop,
    play() {
      if (playing) return;
      if (reduceMotion.matches) { showStill(); return; }
      playing = true; last = 0;
      raf = requestAnimationFrame(frame);
    },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(seconds) { clock = ((seconds % loop) + loop) % loop; draw(clock); },
    destroy() { api.pause(); observer.disconnect(); svg.remove(); },
  };

  // only animate while visible on screen
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) api.play(); else api.pause();
  });
  observer.observe(container);
  draw(0);
  return api;
}

/** Mount every element marked with data-ird-line. */
export function initLineAnimations(root = document) {
  // Each element is mounted once, however often this runs.
  return [...root.querySelectorAll('[data-ird-line]:not([data-ird-line-mounted])')].map((node) => {
    node.setAttribute('data-ird-line-mounted', '');
    const options = () => ({
      slides: node.dataset.slides ? node.dataset.slides.split(',').map((s) => s.trim()) : undefined,
      speed: node.dataset.speed ? Number(node.dataset.speed) : 1,
      glow: node.dataset.glow !== 'false',
      bleed: node.hasAttribute('data-bleed'),
    });
    let anim = mountLineAnimation(node, options());
    // A bled line is measured to its box: when the box changes width, draw it again.
    if (node.hasAttribute('data-bleed') && 'ResizeObserver' in window) {
      let width = node.clientWidth;
      let timer = 0;
      new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (Math.abs(node.clientWidth - width) < 8) return;
          width = node.clientWidth;
          anim.destroy();
          anim = mountLineAnimation(node, options());
        }, 250);
      }).observe(node);
    }
    return anim;
  });
}

initLineAnimations();