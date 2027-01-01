package app.personal;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** One place the camera may write one photo to. It is never in the gallery, and the next photo takes its place. */
public class Shot extends ContentProvider {
  static final Uri AT = Uri.parse("content://app.personal.shot/meal.jpg");

  private File file() {
    return new File(getContext().getCacheDir(), "meal.jpg");
  }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri uri) { return "image/jpeg"; }
  @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    if (!AT.equals(uri)) throw new FileNotFoundException();
    return ParcelFileDescriptor.open(file(), ParcelFileDescriptor.parseMode(mode));
  }
  @Override public Cursor query(Uri uri, String[] what, String where, String[] with, String order) {
    MatrixCursor is = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
    is.addRow(new Object[] {"meal.jpg", file().length()});
    return is;
  }
  @Override public Uri insert(Uri uri, ContentValues values) { return null; }
  @Override public int delete(Uri uri, String where, String[] with) { return 0; }
  @Override public int update(Uri uri, ContentValues values, String where, String[] with) { return 0; }
}
