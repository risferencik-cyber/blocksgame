import java.awt.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.io.File;

public class IconGen {
  static Color ink = new Color(0x12,0x0f,0x26);
  static Color cream = new Color(0xff,0xf4,0xd6);
  static Color coral = new Color(0xff,0x5d,0x73);
  static Color yellow = new Color(0xff,0xd4,0x47);
  static Color cyan = new Color(0x35,0xd6,0xc4);
  static Color violet = new Color(0x8b,0x6c,0xff);
  static Color lime = new Color(0x8b,0xe0,0x5a);

  static void block(Graphics2D g, int x, int y, int s, Color c) {
    g.setColor(c); g.fillRect(x*s, y*s, s, s);
    g.setColor(c.brighter()); g.fillRect(x*s, y*s, s, Math.max(2,s/8));
    g.setColor(c.darker()); g.fillRect(x*s, (y+1)*s - Math.max(2,s/8), s, Math.max(2,s/8));
  }
  static void make(int size, String name) throws Exception {
    BufferedImage img = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = img.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_OFF);
    int u = size/32;
    // background
    g.setColor(ink); g.fillRect(0,0,size,size);
    // border pixel blocks
    g.setColor(violet); g.fillRect(0,0,size,2*u); g.fillRect(0,size-2*u,size,2*u);
    g.fillRect(0,0,2*u,size); g.fillRect(size-2*u,0,2*u,size);
    // little stars
    g.setColor(yellow);
    int[][] stars = {{5,6},{26,5},{4,25},{27,26},{9,3}};
    for (int[] p : stars) g.fillRect(p[0]*u,p[1]*u,u,u);
    // arcade cabinet
    // shadow
    g.setColor(new Color(0,0,0,90)); g.fillRect(8*u,27*u,18*u,2*u);
    // body
    block(g, 7, 5, u*16, coral);
    g.setColor(coral); g.fillRect(7*u,5*u,16*u,22*u);
    g.setColor(coral.brighter()); g.fillRect(7*u,5*u,16*u,u); g.fillRect(7*u,5*u,u,18*u);
    g.setColor(coral.darker()); g.fillRect(22*u,5*u,u,18*u);
    // marquee
    block(g, 9, 7, u*12, yellow);
    g.setColor(ink); g.fillRect(11*u,8*u,2*u,2*u); g.fillRect(15*u,8*u,3*u,2*u); g.fillRect(20*u,8*u,2*u,2*u);
    // screen frame
    g.setColor(ink); g.fillRect(8*u,10*u,14*u,9*u);
    g.setColor(cyan); g.fillRect(9*u,11*u,12*u,7*u);
    g.setColor(new Color(0x0b,0x1f,0x35)); g.fillRect(10*u,12*u,10*u,5*u);
    // screen pixels: little snake
    g.setColor(lime); g.fillRect(11*u,15*u,3*u,u); g.fillRect(13*u,14*u,u,2*u); g.fillRect(14*u,13*halfFix(u),3*u,u);
    g.setColor(yellow); g.fillRect(18*u,14*u,u,u);
    g.setColor(Color.WHITE); g.fillRect(15*u,13*u,u,u);
    // control deck
    g.setColor(ink); g.fillRect(8*u,20*u,14*u,3*u);
    g.setColor(cream); g.fillRect(10*u,21*u,2*u,2*u);
    g.setColor(yellow); g.fillRect(11*u,20*u,u,4*u); g.fillRect(10*u,21*u,3*u,u);
    g.setColor(cyan); g.fillRect(15*u,21*u,u,u);
    g.setColor(coral); g.fillRect(17*u,21*u,u,u);
    // legs
    g.setColor(ink); g.fillRect(9*u,25*u,3*u,3*u); g.fillRect(19*u,25*u,3*u,3*u);
    // bottom accent
    g.dispose();
    ImageIO.write(img, "png", new File("assets/icons/" + name));
  }
  static int halfFix(int u){ return u; }
  public static void main(String[] a) throws Exception {
    make(512, "icon-512.png");
    make(192, "icon-192.png");
    make(180, "apple-touch-icon.png");
  }
}
