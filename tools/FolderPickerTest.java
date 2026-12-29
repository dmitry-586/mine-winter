import java.awt.*;
import java.awt.event.WindowEvent;
import java.nio.file.*;
import javax.swing.*;

// Exercise the actual Swing chooser from the built JAR, without mouse coordinates.
public class FolderPickerTest {
    static JFileChooser findChooser(Container parent) {
        for (Component child : parent.getComponents()) {
            if (child instanceof JFileChooser) return (JFileChooser)child;
            if (child instanceof Container) {
                JFileChooser chooser = findChooser((Container)child);
                if (chooser != null) return chooser;
            }
        }
        return null;
    }

    public static void main(String[] args) throws Exception {
        Path game = Paths.get("Моя игра").toAbsolutePath();
        if (!Whiteout.DATA.startsWith(game.getParent()) || Files.exists(Whiteout.SAVED_DIR))
            throw new IllegalStateException("Run in an isolated test directory with empty settings");
        Files.createDirectories(game.resolve("versions"));
        Whiteout.gui = true;
        Whiteout.message = new JLabel();
        Toolkit.getDefaultToolkit().addAWTEventListener(event -> {
            if (event.getID() != WindowEvent.WINDOW_OPENED) return;
            JFileChooser chooser = findChooser(((WindowEvent)event).getWindow());
            if (chooser != null) {
                chooser.setSelectedFile(game.toFile());
                chooser.approveSelection();
            }
        }, AWTEvent.WINDOW_EVENT_MASK);

        Whiteout.run(new String[]{"--check"});
        if (!Files.isSameFile(game, Whiteout.locate()))
            throw new AssertionError("Selected folder was not remembered");
        System.out.println("Folder picker saved the selected Minecraft directory");
    }
}
