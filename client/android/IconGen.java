import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;

public class IconGen {
  public static void main(String[] args) throws Exception {
    File src = new File(args[0]);
    File resDir = new File(args[1]);
    BufferedImage img = ImageIO.read(src);
    int[] legacy = {48, 72, 96, 144, 192};
    String[] dens = {"mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"};
    for (int i = 0; i < legacy.length; i++) {
      File dir = new File(resDir, "mipmap-" + dens[i]);
      save(scale(img, legacy[i]), new File(dir, "ic_launcher.png"));
      save(scale(img, legacy[i]), new File(dir, "ic_launcher_round.png"));
    }
    int[] fg = {108, 162, 216, 324, 432};
    for (int i = 0; i < fg.length; i++) {
      File dir = new File(resDir, "mipmap-" + dens[i]);
      int size = fg[i];
      int inner = (int) Math.round(size * 0.62);
      BufferedImage canvas = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
      Graphics2D g = canvas.createGraphics();
      g.drawImage(scale(img, inner), (size - inner) / 2, (size - inner) / 2, null);
      g.dispose();
      save(canvas, new File(dir, "ic_launcher_foreground.png"));
    }
    System.out.println("icons generated");
  }

  static BufferedImage scale(BufferedImage src, int size) {
    BufferedImage out = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = out.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
    g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
    g.drawImage(src, 0, 0, size, size, null);
    g.dispose();
    return out;
  }

  static void save(BufferedImage img, File f) throws Exception {
    ImageIO.write(img, "png", f);
  }
}
